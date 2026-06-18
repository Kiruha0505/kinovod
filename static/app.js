// API
async function apiCall(url, options = {}) {
    const response = await fetch(url, {
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        ...options,
        body: options.body ? JSON.stringify(options.body) : undefined
    });
    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Ошибка');
    }
    return response.json();
}

//cостояние
let currentUser = null;
let allMovies = [];
let currentGenre = 'all';
let currentSort = 'default';

// Навигация
function navigateTo(page, params = {}) {
    let hash = `#${page}`;
    if (Object.keys(params).length) {
        hash += '?' + new URLSearchParams(params).toString();
    }
    window.location.hash = hash;
}

function getCurrentPage() {
    const hash = window.location.hash.slice(1);
    const [page, query] = hash.split('?');
    const params = new URLSearchParams(query || '');
    return { page: page || 'home', params };
}

//главная страница
async function renderHome() {
    const app = document.getElementById('app');
    app.innerHTML = `
        <div class="hero-section mb-4">
            <h1 class="display-4">Добро пожаловать в Киновод!</h1>
            <p class="lead">Смотрите любимые фильмы, ставьте оценки и получайте персонализированные рекомендации.</p>
            <hr class="my-3">
        </div>
        <div class="d-flex flex-wrap justify-content-between align-items-center mb-3 gap-2">
            <h2>Фильмы</h2>
            <div class="d-flex gap-2 flex-wrap">
                <input type="text" id="search-input" class="form-control" placeholder=" Поиск по названию..." style="width: 220px;">
                <select id="genre-filter" class="form-select w-auto">
                    <option value="all">Все жанры</option>
                    <option value="Фантастика">Фантастика</option>
                    <option value="Боевик">Боевик</option>
                    <option value="Драма">Драма</option>
                    <option value="Триллер">Триллер</option>
                    <option value="Романтика">Романтика</option>
                </select>
                <select id="sort-select" class="form-select w-auto">
                    <option value="default">По умолчанию</option>
                    <option value="rating_desc">По рейтингу (сначала высокие)</option>
                    <option value="rating_asc">По рейтингу (сначала низкие)</option>
                </select>
            </div>
        </div>

        <!-- РАСШИРЕННЫЕ ФИЛЬТРЫ (улучшенная видимость) -->
        <div class="row mb-4 p-3 rounded-3 align-items-end" style="background: rgba(17, 24, 39, 0.95); border: 1px solid #4b5563;">
            <div class="col-md-3">
                <label class="form-label text-light mb-1">Год выпуска</label>
                <div class="d-flex gap-2">
                    <input type="number" id="year-min" class="form-control bg-dark text-white border-secondary" placeholder="От" style="width: 100%;">
                    <input type="number" id="year-max" class="form-control bg-dark text-white border-secondary" placeholder="До" style="width: 100%;">
                </div>
            </div>
            <div class="col-md-3">
                <label class="form-label text-light mb-1">Длительность (мин)</label>
                <div class="d-flex gap-2">
                    <input type="number" id="duration-min" class="form-control bg-dark text-white border-secondary" placeholder="От" style="width: 100%;">
                    <input type="number" id="duration-max" class="form-control bg-dark text-white border-secondary" placeholder="До" style="width: 100%;">
                </div>
            </div>
            <div class="col-md-3">
                <label class="form-label text-light mb-1">Минимальный рейтинг</label>
                <input type="number" id="rating-min" class="form-control bg-dark text-white border-secondary" placeholder="Например 7.5" step="0.5" min="0" max="10">
            </div>
            <div class="col-md-3">
                <button id="clear-filters" class="btn btn-secondary w-100">Сбросить фильтры</button>
            </div>
        </div>

        <div id="movies-grid" class="row">Загрузка...</div>
    `;

    //загрузка фильмов с сервера
    await loadMoviesFromServer();

    //обработчики поиска, жанра, сортировки
    document.getElementById('genre-filter').addEventListener('change', () => {
        currentGenre = document.getElementById('genre-filter').value;
        loadMoviesFromServer();
    });
    document.getElementById('sort-select').addEventListener('change', () => {
        currentSort = document.getElementById('sort-select').value;
        filterAndRenderMovies();
    });
    document.getElementById('search-input').addEventListener('input', () => {
        filterAndRenderMovies();
    });

    // Обработчики расширенных фильтров
    document.getElementById('year-min')?.addEventListener('change', loadMoviesFromServer);
    document.getElementById('year-max')?.addEventListener('change', loadMoviesFromServer);
    document.getElementById('duration-min')?.addEventListener('change', loadMoviesFromServer);
    document.getElementById('duration-max')?.addEventListener('change', loadMoviesFromServer);
    document.getElementById('rating-min')?.addEventListener('change', loadMoviesFromServer);
    document.getElementById('clear-filters')?.addEventListener('click', () => {
        document.getElementById('year-min').value = '';
        document.getElementById('year-max').value = '';
        document.getElementById('duration-min').value = '';
        document.getElementById('duration-max').value = '';
        document.getElementById('rating-min').value = '';
        loadMoviesFromServer();
    });
}

async function loadMoviesFromServer() {
    const genre = document.getElementById('genre-filter')?.value || 'all';
    const searchTerm = document.getElementById('search-input')?.value.toLowerCase() || '';
    const yearMin = document.getElementById('year-min')?.value;
    const yearMax = document.getElementById('year-max')?.value;
    const durationMin = document.getElementById('duration-min')?.value;
    const durationMax = document.getElementById('duration-max')?.value;
    const ratingMin = document.getElementById('rating-min')?.value;
    
    let url = `/api/movies?genre=${genre}`;
    if (yearMin) url += `&year_min=${yearMin}`;
    if (yearMax) url += `&year_max=${yearMax}`;
    if (durationMin) url += `&duration_min=${durationMin}`;
    if (durationMax) url += `&duration_max=${durationMax}`;
    if (ratingMin) url += `&rating_min=${ratingMin}`;
    
    try {
        const movies = await apiCall(url);
        allMovies = movies;
        filterAndRenderMovies(); 
    } catch (err) {
        console.error(err);
        document.getElementById('movies-grid').innerHTML = '<p>Ошибка загрузки фильмов</p>';
    }
}

function filterAndRenderMovies() {
    const searchTerm = document.getElementById('search-input')?.value.toLowerCase() || '';
    const genre = currentGenre;
    const sort = currentSort;

    let filtered = [...allMovies];
    if (genre !== 'all') filtered = filtered.filter(m => m.genre === genre);
    if (searchTerm) filtered = filtered.filter(m => m.title.toLowerCase().includes(searchTerm));
    if (sort === 'rating_desc') filtered.sort((a, b) => b.avg_rating - a.avg_rating);
    else if (sort === 'rating_asc') filtered.sort((a, b) => a.avg_rating - b.avg_rating);
    else filtered.sort((a, b) => a.id - b.id);

    const grid = document.getElementById('movies-grid');
    if (!filtered.length) {
        grid.innerHTML = '<p>Фильмы не найдены</p>';
        return;
    }

    grid.innerHTML = filtered.map(m => `
        <div class="col-md-3 mb-4 movie-card" data-id="${m.id}">
            <div class="card h-100">
                <img src="${m.poster}" class="card-img-top" alt="${m.title}" onerror="this.src='https://via.placeholder.com/300x450?text=No+Image'">
                <div class="card-body">
                    <h5 class="card-title">${m.title}</h5>
                    <p class="card-text">${m.genre}, ${m.year}<br> ${m.avg_rating}</p>
                    <div class="d-flex justify-content-between align-items-center mt-2">
                        ${currentUser ? `
                            <select class="form-select form-select-sm w-auto quick-rating" data-id="${m.id}" style="width: 80px;">
                                <option value="0">Оценка</option>
                                ${[...Array(10).keys()].map(i => `<option value="${i+1}" ${(m.user_rating == i+1) ? 'selected' : ''}>${i+1}</option>`).join('')}
                            </select>
                            <button class="btn btn-sm btn-success watch-quick" data-id="${m.id}">Смотреть</button>
                        ` : `<button class="btn btn-sm btn-secondary" onclick="showAuthModal()">Войдите</button>`}
                        <button class="btn btn-sm btn-primary details-btn" data-id="${m.id}">Детали</button>
                    </div>
                </div>
            </div>
        </div>
    `).join('');

    if (currentUser) {
        document.querySelectorAll('.quick-rating').forEach(select => {
            select.addEventListener('change', async (e) => {
                const movieId = select.dataset.id;
                const rating = parseInt(select.value);
                if (rating > 0) {
                    try {
                        await apiCall(`/api/rate/${movieId}`, { method: 'POST', body: { rating } });
                        await loadMoviesFromServer();
                    } catch (err) { alert(err.message); }
                }
            });
        });
        document.querySelectorAll('.watch-quick').forEach(btn => {
            btn.addEventListener('click', async (e) => {
                e.stopPropagation();
                const movieId = btn.dataset.id;
                await apiCall(`/api/watch/${movieId}`, { method: 'POST' });
                navigateTo('movie', { id: movieId });
            });
        });
    }
    document.querySelectorAll('.details-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const id = btn.dataset.id;
            navigateTo('movie', { id });
        });
    });
}

//Страница фильма
async function renderMovie() {
    const params = getCurrentPage().params;
    const movieId = params.get('id');
    if (!movieId) return navigateTo('home');
    
    const movie = await apiCall(`/api/movie/${movieId}`);
    const app = document.getElementById('app');
    app.innerHTML = `
        <div class="row">
            <div class="col-md-4">
                <img src="${movie.poster}" class="img-fluid rounded" onerror="this.src='https://via.placeholder.com/400x600?text=No+Image'">
            </div>
            <div class="col-md-8">
                <h2>${movie.title} (${movie.year})</h2>
                <p>${movie.description}</p>
                <p><strong>Жанр:</strong> ${movie.genre} | <strong>Длительность:</strong> ${movie.duration} мин</p>
                <p><strong>Средняя оценка:</strong>  <span id="avg-rating">${movie.avg_rating}</span></p>
                ${currentUser ? `
                    <div class="mb-3">
                        <label>Ваша оценка (1-10):</label>
                        <select id="rating-select" class="form-select w-auto">
                            <option value="0">Выберите</option>
                            ${[...Array(10).keys()].map(i => `<option value="${i+1}" ${(movie.user_rating == i+1) ? 'selected' : ''}>${i+1}</option>`).join('')}
                        </select>
                    </div>
                    <button id="watch-btn" class="btn btn-success">Смотреть фильм</button>
                ` : `<a href="#" id="login-prompt" class="btn btn-secondary">Войдите, чтобы оценить или смотреть</a>`}
            </div>
        </div>
        <div id="player-container" class="mt-4" style="display:none;">
            <div class="ratio ratio-16x9">
                <iframe src="${movie.video_url}" allowfullscreen></iframe>
            </div>
        </div>
    `;

    if (currentUser) {
        const ratingSelect = document.getElementById('rating-select');
        ratingSelect.addEventListener('change', async () => {
            const rating = parseInt(ratingSelect.value);
            if (rating > 0) {
                await apiCall(`/api/rate/${movieId}`, { method: 'POST', body: { rating } });
                navigateTo('movie', { id: movieId });
            }
        });
        document.getElementById('watch-btn').addEventListener('click', async () => {
            await apiCall(`/api/watch/${movieId}`, { method: 'POST' });
            document.getElementById('player-container').style.display = 'block';
        });
    } else {
        document.getElementById('login-prompt').addEventListener('click', () => showAuthModal());
    }
}

//рекомендации с выбором жанра 
async function renderRecommendations() {
    if (!currentUser) return navigateTo('home');
    const params = new URLSearchParams(window.location.hash.split('?')[1] || '');
    const currentGenre = params.get('genre') || 'all';
    
    const app = document.getElementById('app');
    app.innerHTML = `
        <div class="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
            <h2>Рекомендованные фильмы</h2>
            <select id="rec-genre-filter" class="form-select w-auto">
                <option value="all">Все жанры</option>
                <option value="Фантастика">Фантастика</option>
                <option value="Боевик">Боевик</option>
                <option value="Драма">Драма</option>
                <option value="Триллер">Триллер</option>
                <option value="Романтика">Романтика</option>
            </select>
        </div>
        <div id="rec-list" class="row">Загрузка...</div>
    `;
    const select = document.getElementById('rec-genre-filter');
    select.value = currentGenre;
    select.addEventListener('change', () => {
        navigateTo('recommendations', { genre: select.value });
    });
    await loadRecommendations(currentGenre);
}

async function loadRecommendations(genre) {
    const container = document.getElementById('rec-list');
    if (!container) return;
    try {
        const recs = await apiCall(`/api/recommendations?genre=${genre}`);
        if (!recs.length) {
            container.innerHTML = '<p> Нет рекомендаций для выбранного жанра. Попробуйте другой жанр или поставьте больше оценок.</p>';
            return;
        }
        container.innerHTML = recs.map(r => `
            <div class="col-md-4 mb-4">
                <div class="card h-100">
                    <img src="${r.poster}" class="card-img-top" style="height: 300px; object-fit: cover;" onerror="this.src='https://via.placeholder.com/300x450?text=No+Image'">
                    <div class="card-body">
                        <h5 class="card-title">${r.title}</h5>
                        <button class="btn btn-primary rec-details-btn" data-id="${r.id}">Подробнее</button>
                    </div>
                </div>
            </div>
        `).join('');
        document.querySelectorAll('.rec-details-btn').forEach(btn => {
            btn.addEventListener('click', () => navigateTo('movie', { id: btn.dataset.id }));
        });
    } catch (err) {
        container.innerHTML = '<p>Ошибка загрузки рекомендаций</p>';
    }
}

//  Статистика
async function renderStats() {
    if (!currentUser) return navigateTo('home');
    const stats = await apiCall('/api/stats');
    const app = document.getElementById('app');
    
    if (!stats.labels || stats.labels.length === 0) {
        app.innerHTML = '<p> Нет данных для статистики. Поставьте хотя бы одну оценку фильму.</p>';
        return;
    }
    
    app.innerHTML = `
        <h2>Ваша статистика по жанрам</h2>
        <p class="text-muted">Средняя оценка (по 10-балльной шкале) по каждому жанру</p>
        <div class="row">
            <div class="col-md-6">
                <canvas id="genreChart" width="400" height="400"></canvas>
            </div>
            <div class="col-md-6">
                <table class="table table-dark table-striped">
                    <thead>
                        <tr><th>Жанр</th><th>Средняя оценка</th></tr>
                    </thead>
                    <tbody id="stats-table"></tbody>
                </table>
            </div>
        </div>
    `;
    
    //таблица
    const tbody = document.getElementById('stats-table');
    tbody.innerHTML = stats.labels.map((label, idx) => `
        <tr><td>${label}</td><td> ${stats.values[idx].toFixed(1)} / 10</td></tr>
    `).join('');
    
    //круговая диаграмма
    const ctx = document.getElementById('genreChart').getContext('2d');
    new Chart(ctx, {
        type: 'pie',
        data: {
            labels: stats.labels,
            datasets: [{ 
                data: stats.values, 
                backgroundColor: ['#ff6384', '#36a2eb', '#cc65fe', '#ffce56', '#4bc0c0', '#ff9f40'],
                borderWidth: 0
            }]
        },
        options: { 
            responsive: true,
            plugins: {
                legend: { position: 'top' },
                tooltip: { callbacks: { label: (ctx) => `${ctx.label}: ${ctx.raw.toFixed(1)} / 10` } }
            }
        }
    });
}

// Профиль
async function renderProfile() {
    if (!currentUser) return navigateTo('home');

    const [history, ratings] = await Promise.all([
        apiCall('/api/history'),
        apiCall('/api/ratings')
    ]);

    
    const sortedRatings = [...ratings].sort((a, b) => b.rating - a.rating);
    
    
    const avgUserRating = ratings.length 
        ? (ratings.reduce((sum, r) => sum + r.rating, 0) / ratings.length).toFixed(1)
        : 0;

    const app = document.getElementById('app');
    app.innerHTML = `
        <div class="profile-container">
            <h2 class="profile-title">👤 Личный кабинет</h2>
            <div class="profile-grid">
                <!-- Левая колонка: аватар и данные -->
                <div class="profile-left">
                    <div class="avatar-card">
                        <div class="avatar-icon">
                            <i class="bi bi-person-circle" style="font-size: 5rem; color: var(--primary);"></i>
                        </div>
                        <div class="user-email">${currentUser.email}</div>
                        <div class="user-stats">
                            <span> Оценок: ${ratings.length}</span>
                            <span> Просмотров: ${history.length}</span>
                            <span> Средняя: ${avgUserRating} / 10</span>
                        </div>
                    </div>
                    <div class="settings-card">
                        <h4><i class="bi bi-gear"></i> Настройки</h4>
                        <div class="setting-item">
                            <label>Новый email</label>
                            <input type="email" id="new-email" class="form-control" placeholder="Email" value="${currentUser.email}">
                            <button id="update-email" class="btn btn-primary mt-2">Обновить email</button>
                        </div>
                        <div class="setting-item">
                            <label>Старый пароль</label>
                            <input type="password" id="old-password" class="form-control" placeholder="Старый пароль">
                            <label class="mt-2">Новый пароль</label>
                            <input type="password" id="new-password" class="form-control" placeholder="Новый пароль">
                            <button id="update-password" class="btn btn-warning mt-2">Сменить пароль</button>
                        </div>
                    </div>
                </div>

                <!-- Правая колонка: история и оценки -->
                <div class="profile-right">
                    <div class="history-card">
                        <h4><i class="bi bi-clock-history"></i> История просмотров</h4>
                        <div class="scrollable-list">
                            ${history.length === 0 
                                ? '<div class="empty-message">Вы ещё не смотрели фильмы</div>' 
                                : history.map(h => `
                                    <div class="list-item">
                                        <span> ${h.title}</span>
                                        <span class="date">${new Date(h.watched_at).toLocaleDateString()}</span>
                                    </div>
                                `).join('')
                            }
                        </div>
                    </div>
                    <div class="ratings-card">
                        <h4><i class="bi bi-star-fill"></i> Мои оценки (от лучших к худшим)</h4>
                        <div class="scrollable-list">
                            ${sortedRatings.length === 0 
                                ? '<div class="empty-message">Вы ещё не оценили ни одного фильма</div>' 
                                : sortedRatings.map(r => `
                                    <div class="list-item rating-item">
                                        <span>${r.title}</span>
                                        <span class="rating-value"> ${r.rating}/10</span>
                                    </div>
                                `).join('')
                            }
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `;

    //обработчики кнопок
    document.getElementById('update-email')?.addEventListener('click', async () => {
        const newEmail = document.getElementById('new-email').value;
        if (!newEmail) return alert('Введите email');
        try {
            await apiCall('/api/change_email', { method: 'POST', body: { email: newEmail } });
            alert('Email успешно изменён');
            await checkAuthStatus();
            renderProfile();
        } catch (err) { alert(err.message); }
    });

    document.getElementById('update-password')?.addEventListener('click', async () => {
        const oldPwd = document.getElementById('old-password').value;
        const newPwd = document.getElementById('new-password').value;
        if (!oldPwd || !newPwd) return alert('Заполните оба поля');
        try {
            await apiCall('/api/change_password', { method: 'POST', body: { old_password: oldPwd, new_password: newPwd } });
            alert('Пароль изменён. Пожалуйста, войдите заново.');
            logout();
        } catch (err) { alert(err.message); }
    });
}

//Авторизация
function showAuthModal() {
    const modalHtml = `
        <div class="modal fade" id="authModal" tabindex="-1">
            <div class="modal-dialog">
                <div class="modal-content">
                    <div class="modal-header">
                        <h5 class="modal-title">Вход / Регистрация</h5>
                        <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
                    </div>
                    <div class="modal-body">
                        <ul class="nav nav-tabs" id="authTabs">
                            <li class="nav-item"><a class="nav-link active" data-tab="login">Вход</a></li>
                            <li class="nav-item"><a class="nav-link" data-tab="register">Регистрация</a></li>
                        </ul>
                        <div id="login-form" class="mt-3">
                            <input type="email" id="login-email" class="form-control mb-2" placeholder="Email">
                            <input type="password" id="login-password" class="form-control mb-2" placeholder="Пароль">
                            <button id="login-submit" class="btn btn-primary">Войти</button>
                        </div>
                        <div id="register-form" class="mt-3" style="display:none;">
                            <input type="email" id="reg-email" class="form-control mb-2" placeholder="Email">
                            <input type="password" id="reg-password" class="form-control mb-2" placeholder="Пароль">
                            <button id="reg-submit" class="btn btn-success">Зарегистрироваться</button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `;
    document.body.insertAdjacentHTML('beforeend', modalHtml);
    const modal = new bootstrap.Modal(document.getElementById('authModal'));
    modal.show();

    document.querySelectorAll('[data-tab]').forEach(tab => {
        tab.addEventListener('click', (e) => {
            const tabName = tab.dataset.tab;
            document.getElementById('login-form').style.display = tabName === 'login' ? 'block' : 'none';
            document.getElementById('register-form').style.display = tabName === 'register' ? 'block' : 'none';
        });
    });
    document.getElementById('login-submit').addEventListener('click', async () => {
        const email = document.getElementById('login-email').value;
        const password = document.getElementById('login-password').value;
        try {
            await apiCall('/api/login', { method: 'POST', body: { email, password } });
            modal.hide();
            await checkAuthStatus();
            navigateTo('home');
        } catch (err) { alert(err.message); }
    });
    document.getElementById('reg-submit').addEventListener('click', async () => {
        const email = document.getElementById('reg-email').value;
        const password = document.getElementById('reg-password').value;
        try {
            await apiCall('/api/register', { method: 'POST', body: { email, password } });
            modal.hide();
            await checkAuthStatus();
            navigateTo('home');
        } catch (err) { alert(err.message); }
    });
}

async function logout() {
    await apiCall('/api/logout', { method: 'POST' });
    currentUser = null;
    updateNavbar();
    navigateTo('home');
}

async function checkAuthStatus() {
    try {
        const user = await apiCall('/api/me');
        currentUser = user;
    } catch (e) {
        currentUser = null;
    }
    updateNavbar();
}

function updateNavbar() {
    const nav = document.getElementById('auth-nav');
    if (currentUser) {
        nav.innerHTML = `
            <li class="nav-item"><a class="nav-link" href="#" data-page="recommendations"> Рекомендации</a></li>
            <li class="nav-item"><a class="nav-link" href="#" data-page="stats"> Статистика</a></li>
            <li class="nav-item"><a class="nav-link" href="#" data-page="profile"> Профиль</a></li>
            <li class="nav-item"><a class="nav-link" href="#" data-page="logout"> Выход</a></li>
        `;
    } else {
        nav.innerHTML = `<li class="nav-item"><a class="nav-link" href="#" data-page="login"> Вход</a></li>`;
    }
    document.querySelectorAll('#auth-nav .nav-link').forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const page = link.dataset.page;
            if (page === 'logout') logout();
            else if (page === 'login') showAuthModal();
            else navigateTo(page);
        });
    });
    const homeLink = document.getElementById('nav-home');
    if (homeLink) homeLink.addEventListener('click', (e) => { e.preventDefault(); navigateTo('home'); });
}

// Роутер 
async function router() {
    await checkAuthStatus();
    const { page } = getCurrentPage();
    switch (page) {
        case 'home': await renderHome(); break;
        case 'movie': await renderMovie(); break;
        case 'recommendations': await renderRecommendations(); break;
        case 'stats': await renderStats(); break;
        case 'profile': await renderProfile(); break;
        default: navigateTo('home');
    }
}

window.addEventListener('hashchange', router);
window.addEventListener('load', () => {
    router();
    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/js/bootstrap.bundle.min.js';
    document.head.appendChild(script);
});