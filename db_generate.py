from app import app, db
from models import User, Movie, WatchHistory, Rating
from werkzeug.security import generate_password_hash
import random
from datetime import datetime, timedelta, timezone

#фильмы  
movies_data = [
    ("Начало", "Умопомрачительный триллер", "Фантастика", 2010, 148, "https://upload.wikimedia.org/wikipedia/ru/b/bc/Poster_Inception_film_2010.jpg", "https://vk.ru/video_ext.php?oid=-233305175&id=456241162&hd=3", 8.8),
    ("Темный рыцарь", "Бэтмен против Джокера", "Боевик", 2008, 152, "https://avatars.mds.yandex.net/i?id=188a1fd670ac6d9c169cc616804f9e92b1f4fe56-4012775-images-thumbs&n=13", "https://vk.ru/video_ext.php?oid=-144607717&id=456239462&hd=4", 9.0),
    ("Криминальное чтиво", "Культовая классика", "Драма", 1994, 154, "https://static.okko.tv/images/v4/c67a6440-9169-4018-b3cc-47731fd5e87c?presetId=4000&amp;width=1200&amp;height=630&amp;scale=1&amp;quality=80", "https://vk.ru/video_ext.php?oid=-227267093&id=456240094&hd=4", 8.5),
    ("Матрица", "Реальность — симуляция", "Фантастика", 1999, 136, "https://avatars.mds.yandex.net/i?id=baf2fadb187a1929908da55121364e91f7199ed2-12422631-images-thumbs&n=13", "https://vk.ru/video_ext.php?oid=-176294899&id=456247458&hd=4", 8.7),
    ("Форрест Гамп", "Жизнь как коробка конфет", "Драма", 1994, 142, "https://avatars.mds.yandex.net/i?id=ae3757962e42b2a29caed85c261d5b5a721f1e7f-10267148-images-thumbs&n=13", "https://vk.ru/video_ext.php?oid=-222609266&id=456240362&hd=3", 8.8),
    ("Гладиатор", "Генерал становится гладиатором", "Боевик", 2000, 155, "https://avatars.mds.yandex.net/i?id=97ea390ed8eef07eba05355f6f07b95f86416286-5661021-images-thumbs&n=13", "https://vk.ru/video_ext.php?oid=-235563873&id=456239194&hd=4", 8.5),
    ("Интерстеллар", "Космическое путешествие", "Фантастика", 2014, 169, "https://avatars.mds.yandex.net/i?id=0f410731f956557b809a2cc58b37e60b46ba23d0-8209451-images-thumbs&n=13", "https://vk.ru/video_ext.php?oid=-233305176&id=456240135&hd=4", 8.6),
    ("Крестный отец", "Сага о мафиозной семье", "Драма", 1972, 175, "https://avatars.mds.yandex.net/i?id=e3a29b27e72d542b7a7fe48d9da576d1daf9b573-4571710-images-thumbs&n=13", "https://vk.ru/video_ext.php?oid=-233305174&id=456241527&hd=4", 9.2),
    ("Бойцовский клуб", "Бессонница ведет к хаосу", "Триллер", 1999, 139, "https://avatars.mds.yandex.net/i?id=76b7fdbaad53c41acec0670d81f13eb2f5a10f62-9147490-images-thumbs&n=13", "https://vk.ru/video_ext.php?oid=-234689197&id=456243852&hd=3", 8.8),
    ("Побег из Шоушенка", "Надежда и дружба", "Драма", 1994, 142, "https://avatars.mds.yandex.net/i?id=29f40824ff0c29d03e026d9c56e43d4ab468deab-5233110-images-thumbs&n=13", "https://vk.ru/video_ext.php?oid=-220018529&id=456243258&hd=4&t=7s", 9.3),
    ("Парк Юрского периода", "Динозавры снова на свободе", "Боевик", 1993, 127, "https://avatars.mds.yandex.net/i?id=0951e98d71657da328ad24b89f28a67fc64a62b0-5161061-images-thumbs&n=13", "https://vk.ru/video_ext.php?oid=-71822322&id=456254498&hd=3", 7.8),
    ("Титаник", "Любовь на тонущем корабле", "Романтика", 1997, 194, "https://avatars.mds.yandex.net/i?id=a6af65dcc135f2df8c231f420218d325661499b0-5092287-images-thumbs&n=13", "https://vk.ru/video_ext.php?oid=-218463181&id=456239225&hd=3", 7.9),
    ("Мстители", "Команда супергероев", "Боевик", 2012, 143, "https://upload.wikimedia.org/wikipedia/ru/8/8a/The_Avengers_%282012_film%29_poster.jpg", "https://vk.ru/video_ext.php?oid=-230308922&id=456239311&hd=4", 8.0),
    ("Джокер", "История происхождения злодея", "Триллер", 2019, 122, "https://avatars.mds.yandex.net/i?id=2ca1e0e7caeefe4abb90c5b3be1903935353c6a3-4960111-images-thumbs&n=13", "https://vk.ru/video_ext.php?oid=-233305174&id=456241180&hd=2", 8.7),
    ("Паразиты", "Классовая борьба", "Триллер", 2019, 132, "https://avatars.mds.yandex.net/i?id=b903cc00db68a51a48879a06d57f3020aa7f3d16-4820974-images-thumbs&n=13", "https://vk.ru/video_ext.php?oid=-203654344&id=456239493&hd=4", 8.6),
    ("Социальная сеть", "История Facebook", "Драма", 2010, 120, "https://avatars.mds.yandex.net/i?id=45d7ce4c5f37e2350c405260bfbe75ad506d69de-5288042-images-thumbs&n=13", "https://vk.ru/video_ext.php?oid=-34289871&id=456240381&hd=3", 7.9),
    ("Одержимость", "Одержимость музыкой", "Драма", 2014, 107, "https://avatars.mds.yandex.net/i?id=b463de38c5bcf4a3d7799f514bd548dd7978ff31-5255597-images-thumbs&n=13", "https://vk.ru/video_ext.php?oid=-236010361&id=456239610&hd=3&t=46s", 8.5),
    ("Безумный Макс: Дорога ярости", "Постапокалиптическая погоня", "Боевик", 2015, 120, "https://avatars.mds.yandex.net/i?id=b28efdd48d9f0d83f5f2209097e0d20677d8eab3-5553205-images-thumbs&n=13", "https://vk.ru/video_ext.php?oid=-221380265&id=456239094&hd=4", 7.9),
    ("Ла-Ла Ленд", "Музыкальная романтика", "Романтика", 2016, 128, "https://avatars.mds.yandex.net/i?id=435b68ea88c5010636574b83c33dfe1a3359900e-11374488-images-thumbs&n=13", "https://vk.ru/video_ext.php?oid=-217672812&id=456239413&hd=3", 8.0),
    ("Прочь", "Ужасы в доме родителей", "Триллер", 2017, 104, "https://avatars.mds.yandex.net/i?id=5a8207eef1918eb8c77f46a316428c091b3d38f2-12582966-images-thumbs&n=13", "https://vk.ru/video_ext.php?oid=-218359460&id=456241551&hd=4&t=30s", 7.7),
]

def generate_rating(target, std=1.5):
    """Генерирует целочисленную оценку от 1 до 10 с нормальным распределением вокруг target."""
    val = random.gauss(target, std)
    return max(1, min(10, round(val)))

def generate_data():
    with app.app_context():
        db.drop_all()
        db.create_all()
        
        #фильмы с целевым рейтингом
        for m in movies_data:
            movie = Movie(
                title=m[0], description=m[1], genre=m[2],
                release_year=m[3], duration=m[4],
                poster_url=m[5], video_url=m[6]
            )
            db.session.add(movie)
        db.session.commit()
        
        all_movies = Movie.query.all()
        movie_targets = {m.id: movies_data[i][7] for i, m in enumerate(all_movies)}
        
        # 600 пользователей + админ
        users = []
        for i in range(1, 601):
            email = f"user{i}@example.com"
            pwd = generate_password_hash("password123")
            user = User(email=email, password_hash=pwd)
            db.session.add(user)
            users.append(user)
        admin = User(email="admin@example.com", password_hash=generate_password_hash("admin"))
        db.session.add(admin)
        db.session.commit()
        
        user_ids = [u.id for u in users] + [admin.id]
        
        watch_entries = []
        rating_entries = []
        
        for user_id in user_ids:
            for mid in movie_targets:
                watched_at = datetime.now(timezone.utc) - timedelta(days=random.randint(0, 365))
                watch_entries.append(WatchHistory(user_id=user_id, movie_id=mid, watched_at=watched_at))
                # 95% вероятность оценки
                if random.random() < 0.95:
                    target = movie_targets[mid]
                    rating_val = generate_rating(target, std=1.5)
                    rating_entries.append(Rating(user_id=user_id, movie_id=mid, rating=rating_val, rated_at=watched_at))
        
        db.session.bulk_save_objects(watch_entries)
        db.session.bulk_save_objects(rating_entries)
        db.session.commit()
        
        print(f" Создано {len(watch_entries)} записей в watch_history (>10 000?) – {len(watch_entries) >= 10000}")
        print(f" Создано {len(rating_entries)} оценок")
        print(f" Фильмов: {len(all_movies)}, пользователей: {len(user_ids)}")
        
        # вывод средних рейтингов фильмов после генерации
        from sqlalchemy import func
        avg_ratings = db.session.query(Movie.title, func.avg(Rating.rating)).join(Rating).group_by(Movie.id).all()
        print("\n🎬 Итоговые средние рейтинги фильмов:")
        for title, avg in avg_ratings:
            print(f"   {title}: {avg:.1f}")

if __name__ == '__main__':
    generate_data()