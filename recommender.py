from models import db, Rating, WatchHistory, Movie
from sqlalchemy import func

def get_recommendations(user_id, genre=None, limit=6):
    # фильмы которые пользователь уже смотрел
    watched_movies = db.session.query(WatchHistory.movie_id).filter(WatchHistory.user_id == user_id).subquery()
    
    #Базовый запрос к фильмам (со средней оценкой)
    query = db.session.query(
        Movie.id, Movie.title, Movie.poster_url, func.avg(Rating.rating).label('avg_rating')
    ).outerjoin(Rating, Movie.id == Rating.movie_id)
    
    # Исключаю просмотренные
    query = query.filter(Movie.id.notin_(watched_movies))
    
    # фильтр по жанру (если указан и не 'all')
    if genre and genre != 'all':
        query = query.filter(Movie.genre == genre)
    
    #группировка и сортировка по средней оценке (высшие вначале)
    recommendations = query.group_by(Movie.id).order_by(func.avg(Rating.rating).desc()).limit(limit).all()
    
    # Если нет фильмов с оценками – берём просто любые не просмотренные
    if not recommendations:
        query2 = db.session.query(Movie.id, Movie.title, Movie.poster_url, db.literal(0).label('avg_rating'))
        if genre and genre != 'all':
            query2 = query2.filter(Movie.genre == genre)
        query2 = query2.filter(Movie.id.notin_(watched_movies)).limit(limit)
        recommendations = query2.all()
    
    return recommendations