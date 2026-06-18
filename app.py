from flask import Flask, request, jsonify, send_from_directory
from flask_login import LoginManager, login_user, logout_user, login_required, current_user
from werkzeug.security import generate_password_hash, check_password_hash
from models import db, User, Movie, WatchHistory, Rating
from recommender import get_recommendations  
from sqlalchemy import func
import os

app = Flask(__name__, static_folder='static', static_url_path='')
app.config['SECRET_KEY'] = 'supersecretkey'
app.config['SQLALCHEMY_DATABASE_URI'] = 'postgresql://postgres:12345@localhost:5432/kinodb'
#app.config['SQLALCHEMY_DATABASE_URI'] = os.environ.get('DATABASE_URL', 'postgresql://postgres:123456@localhost/kinodb')
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False

db.init_app(app)
login_manager = LoginManager()
login_manager.init_app(app)
login_manager.login_view = 'login'

@login_manager.user_loader
def load_user(user_id):
    return User.query.get(int(user_id))

# отдача фронтенда
@app.route('/')
def index():
    return send_from_directory('static', 'index.html')

#API для фильмов
@app.route('/api/movies')
def api_movies():
    genre = request.args.get('genre')
    year_min = request.args.get('year_min', type=int)
    year_max = request.args.get('year_max', type=int)
    duration_min = request.args.get('duration_min', type=int)
    duration_max = request.args.get('duration_max', type=int)
    rating_min = request.args.get('rating_min', type=float)
    
    query = db.session.query(
        Movie.id,
        Movie.title,
        Movie.poster_url,
        Movie.genre,
        Movie.release_year,
        Movie.duration,
        func.coalesce(func.avg(Rating.rating), 0).label('avg_rating')
    ).outerjoin(Rating, Movie.id == Rating.movie_id)
    
    # фильтр по жанру
    if genre and genre != 'all':
        query = query.filter(Movie.genre == genre)
    
    # фильтр по году
    if year_min:
        query = query.filter(Movie.release_year >= year_min)
    if year_max:
        query = query.filter(Movie.release_year <= year_max)
    
    #фильтр по длительности
    if duration_min:
        query = query.filter(Movie.duration >= duration_min)
    if duration_max:
        query = query.filter(Movie.duration <= duration_max)
    
    #Фильтр по минимальной оценке 
    query = query.group_by(Movie.id)
    if rating_min:
        query = query.having(func.coalesce(func.avg(Rating.rating), 0) >= rating_min)
    
    movies = query.limit(30).all()
    return jsonify([{
        'id': m.id,
        'title': m.title,
        'poster': m.poster_url,
        'genre': m.genre,
        'year': m.release_year,
        'duration': m.duration,
        'avg_rating': round(float(m.avg_rating), 1) if m.avg_rating else 0
    } for m in movies])

@app.route('/api/movie/<int:movie_id>')
def api_movie_detail(movie_id):
    m = Movie.query.get_or_404(movie_id)
    avg_rating = db.session.query(func.coalesce(func.avg(Rating.rating), 0)).filter(Rating.movie_id == movie_id).scalar()
    user_rating = None
    if current_user.is_authenticated:
        rating = Rating.query.filter_by(user_id=current_user.id, movie_id=movie_id).first()
        if rating:
            user_rating = rating.rating
    return jsonify({
        'id': m.id,
        'title': m.title,
        'description': m.description,
        'genre': m.genre,
        'year': m.release_year,
        'duration': m.duration,
        'poster': m.poster_url,
        'video_url': m.video_url,
        'user_rating': user_rating,
        'avg_rating': round(float(avg_rating), 1) if avg_rating else 0
    })

#Регистрация 
@app.route('/api/register', methods=['POST'])
def api_register():
    data = request.get_json()
    email = data.get('email')
    password = data.get('password')
    if User.query.filter_by(email=email).first():
        return jsonify({'error': 'Email already exists'}), 400
    hashed = generate_password_hash(password)
    user = User(email=email, password_hash=hashed)
    db.session.add(user)
    db.session.commit()
    login_user(user)
    return jsonify({'message': 'success', 'user_id': user.id})

@app.route('/api/login', methods=['POST'])
def api_login():
    data = request.get_json()
    email = data.get('email')
    password = data.get('password')
    user = User.query.filter_by(email=email).first()
    if user and check_password_hash(user.password_hash, password):
        login_user(user)
        return jsonify({'message': 'success', 'user_id': user.id})
    return jsonify({'error': 'Invalid credentials'}), 401

@app.route('/api/logout', methods=['POST'])
@login_required
def api_logout():
    logout_user()
    return jsonify({'message': 'success'})

@app.route('/api/me')
def api_me():
    if current_user.is_authenticated:
        return jsonify({'id': current_user.id, 'email': current_user.email})
    return jsonify({'error': 'Not logged in'}), 401

#оценки и просмотры 
@app.route('/api/rate/<int:movie_id>', methods=['POST'])
@login_required
def api_rate_movie(movie_id):
    data = request.get_json()
    rating_val = data.get('rating')
    existing = Rating.query.filter_by(user_id=current_user.id, movie_id=movie_id).first()
    if existing:
        existing.rating = rating_val
    else:
        rating = Rating(user_id=current_user.id, movie_id=movie_id, rating=rating_val)
        db.session.add(rating)
    db.session.commit()
    return jsonify({'message': 'rated'})

@app.route('/api/watch/<int:movie_id>', methods=['POST'])
@login_required
def api_watch(movie_id):
    existing = WatchHistory.query.filter_by(user_id=current_user.id, movie_id=movie_id).first()
    if not existing:
        history = WatchHistory(user_id=current_user.id, movie_id=movie_id)
        db.session.add(history)
        db.session.commit()
    return jsonify({'message': 'watched'})

# история и профиль 
@app.route('/api/history')
@login_required
def api_history():
    history = WatchHistory.query.filter_by(user_id=current_user.id).order_by(WatchHistory.watched_at.desc()).all()
    return jsonify([{
        'movie_id': h.movie_id,
        'title': h.movie.title,
        'watched_at': h.watched_at.isoformat()
    } for h in history])

@app.route('/api/ratings')
@login_required
def api_ratings():
    ratings = Rating.query.filter_by(user_id=current_user.id).all()
    return jsonify([{
        'movie_id': r.movie_id,
        'title': r.movie.title,
        'rating': r.rating
    } for r in ratings])

@app.route('/api/change_email', methods=['POST'])
@login_required
def change_email():
    data = request.get_json()
    new_email = data.get('email')
    if not new_email:
        return jsonify({'error': 'Email required'}), 400
    if User.query.filter_by(email=new_email).first():
        return jsonify({'error': 'Email already exists'}), 400
    current_user.email = new_email
    db.session.commit()
    return jsonify({'message': 'Email updated'})

@app.route('/api/change_password', methods=['POST'])
@login_required
def change_password():
    data = request.get_json()
    old_password = data.get('old_password')
    new_password = data.get('new_password')
    if not check_password_hash(current_user.password_hash, old_password):
        return jsonify({'error': 'Wrong old password'}), 401
    current_user.password_hash = generate_password_hash(new_password)
    db.session.commit()
    return jsonify({'message': 'Password updated'})

# Рекомендации
@app.route('/api/recommendations')
@login_required
def api_recommendations():
    genre = request.args.get('genre', 'all')
    recs = get_recommendations(current_user.id, genre=genre if genre != 'all' else None)
    return jsonify([{'id': r[0], 'title': r[1], 'poster': r[2]} for r in recs])
# статистика (круговая диаграмма) 
@app.route('/api/stats')
@login_required
def api_stats():
    genre_ratings = db.session.query(
        Movie.genre, func.avg(Rating.rating).label('avg_rating')
    ).join(Rating).filter(Rating.user_id == current_user.id).group_by(Movie.genre).all()
    return jsonify({
        'labels': [gr[0] for gr in genre_ratings],
        'values': [float(gr[1]) for gr in genre_ratings]
    })

if __name__ == '__main__':
    app.run(debug=True)