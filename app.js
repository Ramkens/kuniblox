// ==================== КОНФИГУРАЦИЯ FIREBASE ====================
const firebaseConfig = {
  apiKey: "AIzaSyAjkCRcZvoA69px_PQY4yu_I4pzrhfzAk8",
  authDomain: "kuniblox-c74be.firebaseapp.com",
  databaseURL: "https://kuniblox-c74be-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "kuniblox-c74be",
  storageBucket: "kuniblox-c74be.firebasestorage.app",
  messagingSenderId: "649824165124",
  appId: "1:649824165124:web:321a1f8426f33caa4b4451",
  measurementId: "G-6NB5EZGS71"
};

// Инициализация Firebase
const app = firebase.initializeApp(firebaseConfig);
const database = firebase.database();

// ==================== ГЛОБАЛЬНЫЕ ПЕРЕМЕННЫЕ ====================
let currentUser = null;
let playerId = null;
let gameScene = null;
let players = {};
let chatMessages = [];

// ==================== СИСТЕМА АККАУНТОВ ====================
function showLogin() {
    document.getElementById('loginModal').style.display = 'flex';
}

function showRegister() {
    hideModals();
    document.getElementById('registerModal').style.display = 'flex';
}

function hideModals() {
    document.getElementById('loginModal').style.display = 'none';
    document.getElementById('registerModal').style.display = 'none';
}

// Регистрация
function register() {
    const username = document.getElementById('regUsername').value.trim();
    const password = document.getElementById('regPassword').value.trim();
    
    if (username.length < 3) {
        alert('Имя должно быть минимум 3 символа');
        return;
    }
    if (password.length < 4) {
        alert('Пароль должен быть минимум 4 символа');
        return;
    }
    
    // Проверяем существующего пользователя
    database.ref('users/' + username).once('value').then(snapshot => {
        if (snapshot.exists()) {
            alert('Это имя уже занято!');
        } else {
            // Создаем нового пользователя
            const userData = {
                username: username,
                password: password, // В реальном проекте нужно хешировать!
                coins: 100,
                skin: 'default',
                lastSeen: Date.now(),
                created: Date.now()
            };
            
            database.ref('users/' + username).set(userData);
            
            // Автоматически входим
            currentUser = userData;
            playerId = username;
            updateUI();
            hideModals();
            joinGameLobby();
            
            // Сохраняем в localStorage
            localStorage.setItem('kuniblox_user', JSON.stringify(userData));
            
            alert('Аккаунт создан! Добро пожаловать в KuniBlox!');
        }
    });
}

// Вход
function login() {
    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value.trim();
    
    database.ref('users/' + username).once('value').then(snapshot => {
        if (snapshot.exists()) {
            const userData = snapshot.val();
            if (userData.password === password) {
                currentUser = userData;
                playerId = username;
                updateUI();
                hideModals();
                joinGameLobby();
                
                // Обновляем lastSeen
                database.ref('users/' + username + '/lastSeen').set(Date.now());
                
                // Сохраняем в localStorage
                localStorage.setItem('kuniblox_user', JSON.stringify(userData));
                
                // Добавляем системное сообщение
                addChatMessage('system', `Игрок ${username} присоединился!`);
            } else {
                alert('Неверный пароль!');
            }
        } else {
            alert('Пользователь не найден!');
        }
    });
}

// Выход
function logout() {
    if (currentUser) {
        database.ref('onlinePlayers/' + playerId).remove();
        addChatMessage('system', `Игрок ${currentUser.username} вышел`);
    }
    
    currentUser = null;
    playerId = null;
    localStorage.removeItem('kuniblox_user');
    updateUI();
    document.getElementById('gameCanvas').style.display = 'none';
}

// Обновление интерфейса
function updateUI() {
    const authButton = document.getElementById('authButton');
    const coinsDisplay = document.getElementById('coinsDisplay');
    
    if (currentUser) {
        authButton.innerHTML = `<i class="fas fa-sign-out-alt"></i> Выйти`;
        authButton.onclick = logout;
        coinsDisplay.textContent = `🪙 ${currentUser.coins || 100}`;
    } else {
        authButton.innerHTML = `<i class="fas fa-sign-in-alt"></i> Войти`;
        authButton.onclick = showLogin;
        coinsDisplay.textContent = '🪙 0';
    }
}

// ==================== СИСТЕМА ОНЛАЙН ИГРОКОВ ====================
function joinGameLobby() {
    if (!currentUser) return;
    
    // Добавляем себя в онлайн игроки
    const playerData = {
        username: currentUser.username,
        skin: currentUser.skin || 'default',
        mode: 'lobby',
        lastUpdate: Date.now()
    };
    
    database.ref('onlinePlayers/' + playerId).set(playerData);
    
    // Слушаем изменения других игроков
    database.ref('onlinePlayers').on('value', snapshot => {
        const playersData = snapshot.val() || {};
        updateOnlinePlayers(playersData);
    });
    
    // Слушаем сообщения чата
    database.ref('chat').limitToLast(20).on('value', snapshot => {
        const messages = snapshot.val() || {};
        updateChat(messages);
    });
}

function updateOnlinePlayers(playersData) {
    const playerList = document.getElementById('playerList');
    const onlineCount = document.getElementById('onlineCount');
    
    // Считаем игроков по режимам
    let builderCount = 0;
    let racingCount = 0;
    let battleCount = 0;
    
    playerList.innerHTML = '';
    
    Object.entries(playersData).forEach(([id, player]) => {
        // Обновляем счетчики режимов
        if (player.mode === 'builder') builderCount++;
        if (player.mode === 'racing') racingCount++;
        if (player.mode === 'battle') battleCount++;
        
        // Добавляем игрока в список
        if (player.username) {
            const playerTag = document.createElement('div');
            playerTag.className = 'player-tag';
            playerTag.innerHTML = `
                <i class="fas fa-user"></i>
                ${player.username}
                <span style="color:#00ff88; font-size:12px;">${player.mode || 'lobby'}</span>
            `;
            playerList.appendChild(playerTag);
        }
    });
    
    // Обновляем счетчики
    onlineCount.textContent = Object.keys(playersData).length;
    document.getElementById('builderPlayers').textContent = builderCount;
    document.getElementById('racingPlayers').textContent = racingCount;
    document.getElementById('battlePlayers').textContent = battleCount;
}

// ==================== СИСТЕМА ЧАТА ====================
function addChatMessage(sender, text) {
    const message = {
        sender: sender,
        text: text,
        timestamp: Date.now(),
        type: sender === 'system' ? 'system' : 'player'
    };
    
    // Сохраняем в Firebase
    database.ref('chat').push(message);
}

function sendMessage() {
    if (!currentUser) {
        alert('Войдите в аккаунт для чата!');
        return;
    }
    
    const input = document.getElementById('messageInput');
    const message = input.value.trim();
    
    if (message) {
        addChatMessage(currentUser.username, message);
        input.value = '';
    }
}

function updateChat(messagesData) {
    const chatMessages = document.getElementById('chatMessages');
    chatMessages.innerHTML = '';
    
    // Преобразуем объект в массив и сортируем по времени
    const messagesArray = Object.values(messagesData);
    messagesArray.sort((a, b) => a.timestamp - b.timestamp);
    
    // Отображаем последние 50 сообщений
    messagesArray.slice(-50).forEach(msg => {
        const messageDiv = document.createElement('div');
        messageDiv.className = 'message';
        
        if (msg.type === 'system') {
            messageDiv.innerHTML = `<strong style="color:#00ff88">${msg.sender}:</strong> ${msg.text}`;
        } else {
            messageDiv.innerHTML = `<strong>${msg.sender}:</strong> ${msg.text}`;
        }
        
        chatMessages.appendChild(messageDiv);
    });
    
    // Скроллим вниз
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

// ==================== ИГРОВАЯ СИСТЕМА ====================
function startGame(mode) {
    if (!currentUser) {
        showLogin();
        return;
    }
    
    document.getElementById('gameCanvas').style.display = 'block';
    
    // Обновляем свой режим в базе
    database.ref('onlinePlayers/' + playerId + '/mode').set(mode);
    
    // Инициализируем игру
    initGame(mode);
}

function initGame(mode) {
    const canvas = document.getElementById('gameCanvas');
    const ctx = canvas.getContext('2d');
    
    // Устанавливаем размеры
    canvas.width = canvas.offsetWidth;
    canvas.height = canvas.offsetHeight;
    
    // Очищаем canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Заголовок режима
    ctx.fillStyle = 'white';
    ctx.font = 'bold 48px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(mode.toUpperCase(), canvas.width/2, canvas.height/3);
    
    // Описание режима
    ctx.font = '24px Arial';
    const descriptions = {
        builder: 'Стройте здания и создавайте миры!',
        racing: 'Гоняйте на суперскоростных машинах!',
        battle: 'Сражайтесь с другими игроками!'
    };
    ctx.fillText(descriptions[mode] || 'Режим игры', canvas.width/2, canvas.height/2);
    
    // Счетчик игроков
    ctx.font = '20px Arial';
    ctx.fillText('Ожидание игроков...', canvas.width/2, canvas.height/1.5);
    
    // Кнопка "Выйти"
    drawButton(ctx, canvas.width/2 - 100, canvas.height - 100, 200, 50, 'Выйти в лобби', '#ff6b6b');
    
    // Обработка кликов
    canvas.onclick = function(event) {
        const rect = canvas.getBoundingClientRect();
        const x = event.clientX - rect.left;
        const y = event.clientY - rect.top;
        
        // Проверка клика по кнопке
        if (x > canvas.width/2 - 100 && x < canvas.width/2 + 100 &&
            y > canvas.height - 100 && y < canvas.height - 50) {
            database.ref('onlinePlayers/' + playerId + '/mode').set('lobby');
            document.getElementById('gameCanvas').style.display = 'none';
        }
    };
    
    // Простая игровая логика
    if (mode === 'racing') {
        drawRacingGame(ctx, canvas);
    } else if (mode === 'battle') {
        drawBattleGame(ctx, canvas);
    }
}

function drawButton(ctx, x, y, width, height, text, color) {
    // Тень
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(x + 5, y + 5, width, height);
    
    // Кнопка
    ctx.fillStyle = color;
    ctx.fillRect(x, y, width, height);
    
    // Текст
    ctx.fillStyle = 'white';
    ctx.font = 'bold 18px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x + width/2, y + height/2);
    
    // Обводка
    ctx.strokeStyle = 'white';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, width, height);
}

function drawRacingGame(ctx, canvas) {
    // Простая гоночная трасса
    ctx.fillStyle = '#333';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // Трасса
    ctx.fillStyle = '#888';
    ctx.fillRect(100, 0, canvas.width - 200, canvas.height);
    
    // Разметка
    ctx.strokeStyle = 'white';
    ctx.lineWidth = 3;
    ctx.setLineDash([20, 20]);
    ctx.beginPath();
    ctx.moveTo(canvas.width/2, 0);
    ctx.lineTo(canvas.width/2, canvas.height);
    ctx.stroke();
    ctx.setLineDash([]);
    
    // Машина игрока
    ctx.fillStyle = '#ff0000';
    ctx.fillRect(canvas.width/2 - 25, canvas.height - 100, 50, 100);
    
    // Противники
    ctx.fillStyle = '#00ff00';
    ctx.fillRect(canvas.width/2 - 75, 200, 50, 100);
    
    ctx.fillStyle = '#0000ff';
    ctx.fillRect(canvas.width/2 + 25, 400, 50, 100);
}

function drawBattleGame(ctx, canvas) {
    // Поле битвы
    ctx.fillStyle = '#2a2a2a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // Препятствия
    ctx.fillStyle = '#8b4513';
    ctx.fillRect(200, 150, 100, 100);
    ctx.fillRect(500, 300, 100, 100);
    ctx.fillRect(300, 400, 100, 100);
    
    // Игрок
    ctx.fillStyle = '#00ff88';
    drawPlayer(ctx, 100, 100);
    
    // Противники
    ctx.fillStyle = '#ff6b6b';
    drawPlayer(ctx, 600, 200);
    
    ctx.fillStyle = '#667eea';
    drawPlayer(ctx, 400, 500);
}

function drawPlayer(ctx, x, y) {
    // Голова
    ctx.fillRect(x - 10, y - 30, 20, 20);
    // Тело
    ctx.fillRect(x - 15, y - 10, 30, 40);
    // Ноги
    ctx.fillRect(x - 20, y + 30, 10, 20);
    ctx.fillRect(x + 10, y + 30, 10, 20);
}

// ==================== СИСТЕМА СКИНОВ ====================
function loadSkins() {
    const skinsGrid = document.getElementById('skinsGrid');
    const skins = [
        { id: 'default', name: 'Обычный', emoji: '👤', price: 0 },
        { id: 'ninja', name: 'Ниндзя', emoji: '🥷', price: 50 },
        { id: 'knight', name: 'Рыцарь', emoji: '🤴', price: 100 },
        { id: 'astronaut', name: 'Космонавт', emoji: '👨‍🚀', price: 150 },
        { id: 'robot', name: 'Робот', emoji: '🤖', price: 200 },
        { id: 'wizard', name: 'Волшебник', emoji: '🧙', price: 250 }
    ];
    
    skinsGrid.innerHTML = '';
    
    skins.forEach(skin => {
        const skinCard = document.createElement('div');
        skinCard.className = 'skin-card';
        skinCard.innerHTML = `
            <div class="skin-emoji">${skin.emoji}</div>
            <div><strong>${skin.name}</strong></div>
            <div>${skin.price > 0 ? `🪙 ${skin.price}` : 'Бесплатно'}</div>
            ${skin.price > 0 ? 
                `<button onclick="buySkin('${skin.id}', ${skin.price})" 
                 style="margin-top:5px; padding:5px 10px; background:#667eea; border:none; color:white; border-radius:5px;">
                 Купить
                </button>` :
                `<button onclick="equipSkin('${skin.id}')" 
                 style="margin-top:5px; padding:5px 10px; background:#00ff88; border:none; color:black; border-radius:5px;">
                 ${currentUser?.skin === skin.id ? 'Надет' : 'Надеть'}
                </button>`
            }
        `;
        skinsGrid.appendChild(skinCard);
    });
}

function buySkin(skinId, price) {
    if (!currentUser) {
        alert('Войдите в аккаунт!');
        return;
    }
    
    if (currentUser.coins < price) {
        alert('Недостаточно монет!');
        return;
    }
    
    // Обновляем данные пользователя
    const newCoins = currentUser.coins - price;
    database.ref('users/' + playerId + '/coins').set(newCoins);
    database.ref('users/' + playerId + '/skin').set(skinId);
    
    // Обновляем локальные данные
    currentUser.coins = newCoins;
    currentUser.skin = skinId;
    
    // Обновляем онлайн статус
    database.ref('onlinePlayers/' + playerId + '/skin').set(skinId);
    
    // Сохраняем в localStorage
    localStorage.setItem('kuniblox_user', JSON.stringify(currentUser));
    
    updateUI();
    loadSkins();
    
    alert(`Скин куплен! Надет ${skinId}`);
}

function equipSkin(skinId) {
    if (!currentUser) return;
    
    database.ref('users/' + playerId + '/skin').set(skinId);
    database.ref('onlinePlayers/' + playerId + '/skin').set(skinId);
    
    currentUser.skin = skinId;
    localStorage.setItem('kuniblox_user', JSON.stringify(currentUser));
    
    loadSkins();
}

// ==================== ИНИЦИАЛИЗАЦИЯ ====================
function init() {
    // Проверяем сохраненного пользователя
    const savedUser = localStorage.getItem('kuniblox_user');
    if (savedUser) {
        currentUser = JSON.parse(savedUser);
        playerId = currentUser.username;
        updateUI();
        joinGameLobby();
        addChatMessage('system', `Игрок ${currentUser.username} вернулся!`);
    }
    
    // Загружаем скины
    loadSkins();
    
    // Загружаем первоначальные данные
    database.ref('onlinePlayers').once('value').then(snapshot => {
        updateOnlinePlayers(snapshot.val() || {});
    });
    
    database.ref('chat').limitToLast(20).once('value').then(snapshot => {
        updateChat(snapshot.val() || {});
    });
    
    // Добавляем системное сообщение каждые 5 минут
    setInterval(() => {
        if (currentUser) {
            addChatMessage('system', 'Играйте и зарабатывайте монеты!');
        }
    }, 300000);
}

// Запускаем инициализацию при загрузке
window.onload = init;