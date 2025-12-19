const SIZE = 4;
const game = document.getElementById('game');
const scoreEl = document.getElementById('score');
const undoBtn = document.getElementById('undoBtn');
const restartBtn = document.getElementById('restartBtn');
const leadersBtn = document.getElementById('leadersBtn');
const gameOverModal = document.getElementById('gameOverModal');
const finalScoreEl = document.getElementById('finalScore');
const playerNameInput = document.getElementById('playerName');
const saveScoreBtn = document.getElementById('saveScoreBtn');
const savedMsg = document.getElementById('savedMsg');
const restartModalBtn = document.getElementById('restartModalBtn');
const leadersModal = document.getElementById('leadersModal');
const leadersTable = document.getElementById('leadersTable');
const closeLeadersBtn = document.getElementById('closeLeaders');
const mobileControls = document.getElementById('mobileControls');

let board = [];
let tiles = new Map();
let tileId = 0;
let score = 0;
let prevStates = []; // Массив для хранения предыдущих состояний
let isAnimating = false;
let canUndo = false; // Флаг, разрешающий отмену только последнего хода
let isGameOver = false; // Флаг окончания игры

// Размеры для расчета позиций
const TILE_SIZE = 80;
const GAP = 10;
const STEP = TILE_SIZE + GAP;

/* grid */
const grid = document.createElement('div');
grid.className = 'grid';
for (let i = 0; i < 16; i++) {
  const c = document.createElement('div');
  c.className = 'cell';
  grid.appendChild(c);
}
game.appendChild(grid);

const tilesLayer = document.createElement('div');
tilesLayer.className = 'tiles-layer';
game.appendChild(tilesLayer);

// Инициализация при загрузке
initializeGame();

/* ---------- logic ---------- */
function initializeGame() {
  // Пытаемся загрузить сохраненную игру
  if (!loadGameState()) {
    start();
  }
}

function start() {
  board = Array.from({ length: SIZE }, () => Array(SIZE).fill(null));
  tiles.clear();
  tileId = 0;
  score = 0;
  prevStates = [];
  isAnimating = false;
  canUndo = false;
  isGameOver = false;
  
  // Очищаем все тайлы в DOM
  clearTiles();
  
  spawn(2);
  render();
  closeAllModals();
  showMobileControls();
  saveGameState();
}

function clearTiles() {
  document.querySelectorAll('.tile').forEach(el => el.remove());
}

function spawn(n) {
  const empty = [];
  for (let r = 0; r < SIZE; r++)
    for (let c = 0; c < SIZE; c++)
      if (!board[r][c]) empty.push({ r, c });

  for (let i = 0; i < n && empty.length; i++) {
    const { r, c } = empty.splice(Math.random() * empty.length | 0, 1)[0];
    const value = Math.random() < .9 ? 2 : 4;
    const tile = { 
      id: tileId++, 
      r, 
      c, 
      value,
      isNew: true
    };
    board[r][c] = tile;
    tiles.set(tile.id, tile);
  }
}

function render() {
  scoreEl.textContent = score;

  // Обновляем существующие тайлы и создаем новые
  tiles.forEach(tile => {
    let el = document.getElementById('t' + tile.id);
    const x = tile.c * STEP;
    const y = tile.r * STEP;
    
    if (!el) {
      el = document.createElement('div');
      el.id = 't' + tile.id;
      el.className = `tile v${tile.value}`;
      el.textContent = tile.value;
      el.style.width = `${TILE_SIZE}px`;
      el.style.height = `${TILE_SIZE}px`;
      tilesLayer.appendChild(el);
      
      // Для новых тайлов - анимация появления
      if (tile.isNew) {
        el.style.transform = `translate(${x}px, ${y}px) scale(0)`;
        el.style.opacity = '0';
        
        requestAnimationFrame(() => {
          el.style.transition = 'transform 200ms ease, opacity 200ms ease';
          el.style.transform = `translate(${x}px, ${y}px) scale(1)`;
          el.style.opacity = '1';
          
          setTimeout(() => {
            tile.isNew = false;
            el.style.transition = '';
          }, 200);
        });
      } else {
        el.style.transform = `translate(${x}px, ${y}px)`;
      }
    } else {
      el.className = `tile v${tile.value}`;
      el.textContent = tile.value;
      el.style.width = `${TILE_SIZE}px`;
      el.style.height = `${TILE_SIZE}px`;
      
      // Плавное перемещение
      el.style.transition = 'transform 200ms ease';
      el.style.transform = `translate(${x}px, ${y}px)`;
    }
  });

  // Удаляем тайлы, которых больше нет в tiles Map
  document.querySelectorAll('.tile').forEach(el => {
    const id = +el.id.slice(1);
    if (!tiles.has(id)) {
      const tileToRemove = el;
      tileToRemove.style.transition = 'opacity 200ms ease, transform 200ms ease';
      tileToRemove.style.opacity = '0';
      tileToRemove.style.transform = tileToRemove.style.transform + ' scale(0.5)';
      
      setTimeout(() => {
        if (tileToRemove.parentNode) {
          tileToRemove.remove();
        }
      }, 200);
    }
  });
}

/* ---------- controls ---------- */
window.addEventListener('keydown', e => {
  if (isAnimating || isGameOver) return;
  
  const map = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1]
  };
  if (map[e.key]) {
    e.preventDefault();
    move(map[e.key]);
  }
});

// Мобильные кнопки
mobileControls.addEventListener('click', e => {
  if (isAnimating || isGameOver) return;
  
  const dir = e.target.dataset.dir;
  const map = {
    left: [-1, 0],
    right: [1, 0],
    up: [0, -1],
    down: [0, 1]
  };
  if (map[dir]) {
    move(map[dir]);
  }
});

// Обработка свайпов для мобильных устройств
let touchStartX = 0;
let touchStartY = 0;
let touchEndX = 0;
let touchEndY = 0;

game.addEventListener('touchstart', e => {
  if (isAnimating || isGameOver) return;
  touchStartX = e.touches[0].clientX;
  touchStartY = e.touches[0].clientY;
}, false);

game.addEventListener('touchend', e => {
  if (isAnimating || isGameOver) return;
  touchEndX = e.changedTouches[0].clientX;
  touchEndY = e.changedTouches[0].clientY;
  handleSwipe();
}, false);

function handleSwipe() {
  const dx = touchEndX - touchStartX;
  const dy = touchEndY - touchStartY;
  const minSwipeDistance = 30; // минимальное расстояние для свайпа
  
  if (Math.abs(dx) > Math.abs(dy)) {
    // Горизонтальный свайп
    if (Math.abs(dx) > minSwipeDistance) {
      if (dx > 0) {
        move([1, 0]); // Вправо
      } else {
        move([-1, 0]); // Влево
      }
    }
  } else {
    // Вертикальный свайп
    if (Math.abs(dy) > minSwipeDistance) {
      if (dy > 0) {
        move([0, 1]); // Вниз
      } else {
        move([0, -1]); // Вверх
      }
    }
  }
}

// Функция для глубокого копирования состояния
function deepCopyState() {
  const state = {
    board: Array.from({ length: SIZE }, () => Array(SIZE).fill(null)),
    score: score,
    tiles: [],
    tileId: tileId,
    isGameOver: isGameOver
  };
  
  // Копируем все тайлы
  const tileMap = new Map();
  tiles.forEach(tile => {
    const tileCopy = {
      id: tile.id,
      r: tile.r,
      c: tile.c,
      value: tile.value,
      isNew: tile.isNew
    };
    tileMap.set(tile.id, tileCopy);
    state.tiles.push([tile.id, { ...tileCopy }]);
  });
  
  // Восстанавливаем board с ссылками на копии тайлов
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      const tile = board[r][c];
      if (tile) {
        state.board[r][c] = tileMap.get(tile.id);
      }
    }
  }
  
  return state;
}

function move([dx, dy]) {
  if (isGameOver) return;
  
  isAnimating = true;
  canUndo = false; // Сбрасываем флаг отмены
  
  // Сохраняем состояние перед ходом
  const stateBeforeMove = deepCopyState();
  
  const order = [...Array(SIZE).keys()];
  if (dx > 0 || dy > 0) order.reverse();

  let moved = false;
  const mergedTiles = new Map();

  // Первый проход: находим все слияния
  order.forEach(r => order.forEach(c => {
    const tile = board[r][c];
    if (!tile) return;

    let nr = r, nc = c;
    while (true) {
      const tr = nr + dy, tc = nc + dx;
      if (tr < 0 || tr >= SIZE || tc < 0 || tc >= SIZE) break;

      const target = board[tr][tc];
      if (!target) {
        nr = tr; nc = tc;
      } else if (target.value === tile.value && !mergedTiles.has(target.id) && target.id !== tile.id) {
        mergedTiles.set(target.id, tile.id);
        moved = true;
        break;
      } else {
        break;
      }
    }
  }));

  // Второй проход: выполняем перемещения и слияния
  const tilesToRemove = new Set();
  
  order.forEach(r => order.forEach(c => {
    const tile = board[r][c];
    if (!tile) return;

    let nr = r, nc = c;
    let finalPositionFound = false;
    
    while (!finalPositionFound) {
      const tr = nr + dy, tc = nc + dx;
      if (tr < 0 || tr >= SIZE || tc < 0 || tc >= SIZE) {
        finalPositionFound = true;
        break;
      }

      const target = board[tr][tc];
      if (!target) {
        board[tr][tc] = tile;
        board[nr][nc] = null;
        nr = tr; nc = tc;
        moved = true;
      } else if (mergedTiles.has(target.id) && mergedTiles.get(target.id) === tile.id) {
        // Выполняем слияние
        target.value *= 2;
        board[nr][nc] = null;
        tilesToRemove.add(tile.id);
        score += target.value;
        moved = true;
        finalPositionFound = true;
        
        // Анимация слияния
        const targetEl = document.getElementById('t' + target.id);
        if (targetEl) {
          targetEl.style.zIndex = '10';
          targetEl.style.transition = 'transform 200ms ease';
          targetEl.style.transform = targetEl.style.transform + ' scale(1.2)';
          
          setTimeout(() => {
            if (targetEl) {
              targetEl.style.transform = targetEl.style.transform.replace(' scale(1.2)', '');
              targetEl.style.zIndex = '';
            }
          }, 200);
        }
      } else {
        finalPositionFound = true;
      }
    }
    
    tile.r = nr; tile.c = nc;
  }));

  // Удаляем поглощенные тайлы
  tilesToRemove.forEach(id => {
    tiles.delete(id);
  });

  if (moved) {
    // Сохраняем состояние только если был сделан ход
    prevStates.push(stateBeforeMove);
    canUndo = true;
    
    spawn(1);
    render();
    
    setTimeout(() => {
      isAnimating = false;
      checkGameOver();
      saveGameState();
    }, 250);
  } else {
    isAnimating = false;
    // Если ход не был сделан, не сохраняем состояние
    canUndo = false;
  }
}

function checkGameOver() {
  // Проверяем есть ли пустые ячейки
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      if (!board[r][c]) {
        isGameOver = false;
        return;
      }
    }
  }
  
  // Проверяем возможные ходы
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      const tile = board[r][c];
      if (!tile) continue;
      
      const neighbors = [
        [r-1, c], [r+1, c], [r, c-1], [r, c+1]
      ];
      
      for (const [nr, nc] of neighbors) {
        if (nr >= 0 && nr < SIZE && nc >= 0 && nc < SIZE) {
          const neighbor = board[nr][nc];
          if (!neighbor || neighbor.value === tile.value) {
            isGameOver = false;
            return;
          }
        }
      }
    }
  }
  
  // Игра окончена
  isGameOver = true;
  canUndo = false; // Блокируем отмену хода после завершения игры
  
  setTimeout(() => {
    showGameOver();
  }, 500);
}

function showGameOver() {
  hideMobileControls();
  finalScoreEl.textContent = score;
  gameOverModal.classList.remove('hidden');
  saveGameState();
}

function closeAllModals() {
  gameOverModal.classList.add('hidden');
  leadersModal.classList.add('hidden');
  showMobileControls();
}

function showMobileControls() {
  // Показываем мобильные кнопки только если игра активна и не в модальном окне
  if (!isGameOver && !gameOverModal.classList.contains('hidden') && !leadersModal.classList.contains('hidden')) {
    mobileControls.classList.remove('hidden');
  } else if (window.innerWidth <= 600 && !isGameOver) {
    mobileControls.classList.remove('hidden');
  }
}

function hideMobileControls() {
  mobileControls.classList.add('hidden');
}

/* ---------- undo ---------- */
undoBtn.addEventListener('click', () => {
  if (isAnimating || prevStates.length === 0 || !canUndo || isGameOver) return;
  
  isAnimating = true;
  
  // Берем последнее сохраненное состояние
  const lastState = prevStates.pop();
  
  if (!lastState) {
    isAnimating = false;
    return;
  }
  
  // Восстанавливаем состояние
  board = Array.from({ length: SIZE }, () => Array(SIZE).fill(null));
  tiles.clear();
  
  // Восстанавливаем тайлы
  lastState.tiles.forEach(([id, tileData]) => {
    const tile = {
      id: tileData.id,
      r: tileData.r,
      c: tileData.c,
      value: tileData.value,
      isNew: false
    };
    tiles.set(id, tile);
    board[tile.r][tile.c] = tile;
  });
  
  score = lastState.score;
  tileId = lastState.tileId;
  isGameOver = lastState.isGameOver || false;
  
  // Отключаем возможность повторной отмены
  canUndo = false;
  
  // Полностью перерисовываем
  clearTiles();
  render();
  saveGameState();
  
  setTimeout(() => {
    isAnimating = false;
  }, 200);
});

/* ---------- restart ---------- */
restartBtn.addEventListener('click', () => {
  if (isAnimating) return;
  start();
});

restartModalBtn.addEventListener('click', () => {
  if (isAnimating) return;
  start();
});

/* ---------- Сохранение и загрузка состояния игры ---------- */
function saveGameState() {
  const gameState = {
    board: serializeBoard(),
    tiles: Array.from(tiles.entries()),
    score: score,
    tileId: tileId,
    prevStates: prevStates.slice(-5), // Сохраняем последние 5 состояний
    canUndo: canUndo,
    isGameOver: isGameOver
  };
  
  localStorage.setItem('2048-game-state', JSON.stringify(gameState));
}

function loadGameState() {
  const saved = localStorage.getItem('2048-game-state');
  if (!saved) return false;
  
  try {
    const state = JSON.parse(saved);
    
    if (!state.board || !state.tiles) return false;
    
    // Восстанавливаем основные параметры
    board = deserializeBoard(state.board);
    score = state.score || 0;
    tileId = state.tileId || 0;
    prevStates = state.prevStates || [];
    canUndo = state.canUndo || false;
    isGameOver = state.isGameOver || false;
    
    // Восстанавливаем тайлы
    tiles.clear();
    state.tiles.forEach(([id, tileData]) => {
      const tile = {
        id: tileData.id,
        r: tileData.r,
        c: tileData.c,
        value: tileData.value,
        isNew: false
      };
      tiles.set(id, tile);
    });
    
    // Восстанавливаем ссылки в board
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        if (board[r][c] && typeof board[r][c] === 'object' && board[r][c].id !== undefined) {
          const tileId = board[r][c].id;
          board[r][c] = tiles.get(tileId) || null;
        }
      }
    }
    
    render();
    return true;
  } catch (e) {
    console.error('Ошибка загрузки состояния:', e);
    return false;
  }
}

function serializeBoard() {
  const serialized = Array.from({ length: SIZE }, () => Array(SIZE).fill(null));
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      const tile = board[r][c];
      if (tile) {
        serialized[r][c] = {
          id: tile.id,
          r: tile.r,
          c: tile.c,
          value: tile.value
        };
      }
    }
  }
  return serialized;
}

function deserializeBoard(serialized) {
  const deserialized = Array.from({ length: SIZE }, () => Array(SIZE).fill(null));
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      if (serialized[r][c]) {
        deserialized[r][c] = serialized[r][c];
      }
    }
  }
  return deserialized;
}

/* ---------- leaders ---------- */
function getLeaders() {
  const leaders = JSON.parse(localStorage.getItem('2048-leaders') || '[]');
  return leaders.sort((a, b) => b.score - a.score).slice(0, 10);
}

function saveLeader(name, score) {
  const leaders = getLeaders();
  leaders.push({
    name: name || 'Аноним',
    score,
    date: new Date().toLocaleDateString('ru-RU')
  });
  
  const sorted = leaders.sort((a, b) => b.score - a.score).slice(0, 10);
  localStorage.setItem('2048-leaders', JSON.stringify(sorted));
}

function showLeaders() {
  hideMobileControls();
  const leaders = getLeaders();
  leadersTable.innerHTML = '';
  
  leaders.forEach((leader, index) => {
    const row = document.createElement('tr');
    row.innerHTML = `
      <td>${index + 1}</td>
      <td>${leader.name}</td>
      <td>${leader.score}</td>
      <td>${leader.date}</td>
    `;
    leadersTable.appendChild(row);
  });
  
  leadersModal.classList.remove('hidden');
}

saveScoreBtn.addEventListener('click', () => {
  const name = playerNameInput.value.trim();
  saveLeader(name, score);
  savedMsg.classList.remove('hidden');
  setTimeout(() => savedMsg.classList.add('hidden'), 2000);
  playerNameInput.value = '';
});

leadersBtn.addEventListener('click', showLeaders);
closeLeadersBtn.addEventListener('click', () => {
  leadersModal.classList.add('hidden');
  if (!isGameOver) {
    showMobileControls();
  }
});

// Закрытие модальных окон по клику вне области
window.addEventListener('click', (e) => {
  if (e.target === gameOverModal) {
    gameOverModal.classList.add('hidden');
    if (!isGameOver) {
      showMobileControls();
    }
  }
  if (e.target === leadersModal) {
    leadersModal.classList.add('hidden');
    if (!isGameOver) {
      showMobileControls();
    }
  }
});

// Сохраняем состояние игры при закрытии страницы
window.addEventListener('beforeunload', () => {
  saveGameState();
});