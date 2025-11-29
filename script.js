
(() => {
  const GRID_SIZE = 4;
  const START_MIN = 1;
  const START_MAX = 3;
  const TILE_VALUES = [2, 4];

  const gameEl = document.getElementById('game');
  const scoreEl = document.getElementById('score');
  const undoBtn = document.getElementById('undoBtn');
  const restartBtn = document.getElementById('restartBtn');
  const leaderBtn = document.getElementById('leaderBtn');
  const mobileControls = document.getElementById('mobileControls');
  const gameOverModal = document.getElementById('gameOverModal');
  const leaderModal = document.getElementById('leaderModal');
  const leaderTableBody = document.querySelector('#leaderTable tbody');
  const finalScoreEl = document.getElementById('finalScore');
  const saveSection = document.getElementById('saveSection');
  const playerNameInput = document.getElementById('playerName');
  const saveScoreBtn = document.getElementById('saveScoreBtn');
  const savedMsg = document.getElementById('savedMsg');
  const restartFromModal = document.getElementById('restartFromModal');
  const closeModal = document.getElementById('closeModal');
  const closeLeader = document.getElementById('closeLeader');
  const clearLeaders = document.getElementById('clearLeaders');

  let gridLayer, tilesLayer;

  let board = createEmptyBoard();
  let score = 0;
  let prevState = null;
  let gameOver = false;

  const STATE_KEY = 'game2048_state_v1';
  const LEAD_KEY = 'game2048_leaders_v1';

  function buildGrid() {
    gameEl.innerHTML = '';

    gridLayer = document.createElement('div');
    gridLayer.className = 'grid';
    gameEl.appendChild(gridLayer);

    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        const cell = document.createElement('div');
        cell.className = 'cell';
        cell.dataset.row = r;
        cell.dataset.col = c;
        gridLayer.appendChild(cell);
      }
    }

    tilesLayer = document.createElement('div');
    tilesLayer.className = 'tiles-layer';
    gameEl.appendChild(tilesLayer);
  }

  function createEmptyBoard() {
    return Array.from({length:GRID_SIZE}, () => Array(GRID_SIZE).fill(0));
  }
  function cloneBoard(b){
    return b.map(row => row.slice());
  }

  function randFrom(arr){ return arr[Math.floor(Math.random()*arr.length)]; }

  function emptyCells(b){
    const res=[];
    for(let r=0;r<GRID_SIZE;r++) for(let c=0;c<GRID_SIZE;c++) if(!b[r][c]) res.push({r,c});
    return res;
  }

  function spawnRandom(b, count=1){
    const empties = emptyCells(b);
    if (empties.length===0) return;
    const toSpawn = Math.min(count, empties.length);
    for(let i=0;i<toSpawn;i++){
      const idx = Math.floor(Math.random()*empties.length);
      const pos = empties.splice(idx,1)[0];
      b[pos.r][pos.c] = Math.random() < 0.9 ? 2 : 4;
    }
  }

  function renderBoard(withNewFlags = {}) {
    while (tilesLayer.firstChild) tilesLayer.removeChild(tilesLayer.firstChild);

    for(let r=0;r<GRID_SIZE;r++){
      for(let c=0;c<GRID_SIZE;c++){
        const val = board[r][c];
        if(val){
          const tile = document.createElement('div');
          tile.className = 'tile v' + val;
          tile.textContent = String(val);
          tile.style.left = (c * 25) + '%';
          tile.style.top = (r * 25) + '%';
          tile.dataset.row = r;
          tile.dataset.col = c;
          const key = `${r},${c}`;
          if(withNewFlags[key] === 'new') tile.classList.add('new');
          if(withNewFlags[key] === 'merged') tile.classList.add('merged');
          tilesLayer.appendChild(tile);
        }
      }
    }
    scoreEl.textContent = String(score);
  }

  function compressAndMerge(line){
    const filtered = line.filter(v=>v!==0);
    let gained = 0, moved = false;
    const res = [];
    let skip = false;
    for(let i=0;i<filtered.length;i++){
      if(skip){ skip=false; continue; }
      if(i+1 < filtered.length && filtered[i] === filtered[i+1]){
        const merged = filtered[i]*2;
        res.push(merged);
        gained += merged;
        skip = true;
        moved = true;
      } else {
        res.push(filtered[i]);
      }
    }
    while(res.length < GRID_SIZE) res.push(0);
    if(!moved){
      for(let i=0;i<GRID_SIZE;i++){
        if(res[i] !== line[i]) { moved = true; break; }
      }
    }
    return {newArr:res, gainedScore:gained, moved};
  }

  function moveLeft(){
    let movedAny=false;
    let gained=0;
    const newBoard = createEmptyBoard();
    const newFlags = {}; 
    for(let r=0;r<GRID_SIZE;r++){
      const line = board[r].slice();
      const {newArr,gainedScore,moved} = compressAndMerge(line);
      if(moved) movedAny = true;
      gained += gainedScore;
      newBoard[r] = newArr;
    }
    return applyNewBoard(newBoard, gained, movedAny);
  }

  function moveRight(){
    let movedAny=false;
    let gained=0;
    const newBoard = createEmptyBoard();
    for(let r=0;r<GRID_SIZE;r++){
      const reversed = board[r].slice().reverse();
      const {newArr,gainedScore,moved} = compressAndMerge(reversed);
      if(moved) movedAny = true;
      gained += gainedScore;
      newBoard[r] = newArr.reverse();
    }
    return applyNewBoard(newBoard, gained, movedAny);
  }

  function moveUp(){
    let movedAny=false;
    let gained=0;
    const newBoard = createEmptyBoard();
    for(let c=0;c<GRID_SIZE;c++){
      const col = [];
      for(let r=0;r<GRID_SIZE;r++) col.push(board[r][c]);
      const {newArr,gainedScore,moved} = compressAndMerge(col);
      if(moved) movedAny = true;
      gained += gainedScore;
      for(let r=0;r<GRID_SIZE;r++) newBoard[r][c] = newArr[r];
    }
    return applyNewBoard(newBoard, gained, movedAny);
  }

  function moveDown(){
    let movedAny=false;
    let gained=0;
    const newBoard = createEmptyBoard();
    for(let c=0;c<GRID_SIZE;c++){
      const col = [];
      for(let r=0;r<GRID_SIZE;r++) col.push(board[r][c]);
      const rev = col.slice().reverse();
      const {newArr,gainedScore,moved} = compressAndMerge(rev);
      if(moved) movedAny = true;
      gained += gainedScore;
      const final = newArr.reverse();
      for(let r=0;r<GRID_SIZE;r++) newBoard[r][c] = final[r];
    }
    return applyNewBoard(newBoard, gained, movedAny);
  }

  function applyNewBoard(newBoard, gained, movedAny){
    if(!movedAny) return {moved:false};

    prevState = {board: cloneBoard(board), score: score};

    board = newBoard;
    score += gained;

    const spawnCount = Math.random() < 0.25 ? 2 : 1;
    spawnRandom(board, spawnCount);

    saveState();
    const flags = {};
    const prevEmpties = [];
    for(let r=0;r<GRID_SIZE;r++) for(let c=0;c<GRID_SIZE;c++){
      if(prevState.board[r][c] === 0 && board[r][c] !== 0) {
        flags[`${r},${c}`] = 'new';
      }
    }
    renderBoard(flags);

    if(checkGameOver()){
      onGameOver();
    }
    return {moved:true};
  }

  function checkGameOver(){
    if(emptyCells(board).length > 0) return false;
    for(let r=0;r<GRID_SIZE;r++){
      for(let c=0;c<GRID_SIZE;c++){
        const val = board[r][c];
        if((c+1<GRID_SIZE && board[r][c+1]===val) || (r+1<GRID_SIZE && board[r+1][c]===val)) return false;
      }
    }
    return true;
  }

  function undo(){
    if(!prevState || gameOver) return;
    board = cloneBoard(prevState.board);
    score = prevState.score;
    prevState = null;
    saveState();
    renderBoard();
  }

  function saveState(){
    const data = {
      board,
      score,
      gameOver,
      timestamp: Date.now()
    };
    localStorage.setItem(STATE_KEY, JSON.stringify(data));
  }

  function loadState(){
    const raw = localStorage.getItem(STATE_KEY);
    if(!raw) return false;
    try{
      const data = JSON.parse(raw);
      if(!data || !data.board) return false;
      board = data.board;
      score = data.score || 0;
      gameOver = data.gameOver || false;
      return true;
    } catch(e){ return false; }
  }

  function loadLeaders(){
    try{
      const raw = localStorage.getItem(LEAD_KEY);
      if(!raw) return [];
      return JSON.parse(raw);
    } catch(e){ return []; }
  }
  function saveLeaderEntry(name, points){
    const list = loadLeaders();
    list.push({name: name || '—', score: points, date: (new Date()).toLocaleString()});
    list.sort((a,b)=>b.score - a.score);
    const top = list.slice(0,10);
    localStorage.setItem(LEAD_KEY, JSON.stringify(top));
  }
  function renderLeaders(){
    const list = loadLeaders();
    while (leaderTableBody.firstChild) leaderTableBody.removeChild(leaderTableBody.firstChild);
    list.forEach((item, i) => {
      const tr = document.createElement('tr');
      const tdNum = document.createElement('td'); tdNum.textContent = String(i+1);
      const tdName = document.createElement('td'); tdName.textContent = item.name;
      const tdScore = document.createElement('td'); tdScore.textContent = String(item.score);
      const tdDate = document.createElement('td'); tdDate.textContent = item.date;
      tr.appendChild(tdNum); tr.appendChild(tdName); tr.appendChild(tdScore); tr.appendChild(tdDate);
      leaderTableBody.appendChild(tr);
    });
  }

  function onGameOver(){
    gameOver = true;
    saveState();
    finalScoreEl.textContent = String(score);
    gameOverModal.classList.remove('hidden');
    saveSection.classList.remove('hidden');
    savedMsg.classList.add('hidden');
    playerNameInput.value = '';
    setMobileControlsVisibility(false);
  }

  function newGame(){
    prevState = null;
    board = createEmptyBoard();
    score = 0;
    gameOver = false;
    const startCount = Math.floor(Math.random()*(START_MAX-START_MIN+1)) + START_MIN;
    spawnRandom(board, startCount);
    saveState();
    renderBoard();
    setMobileControlsVisibility(true);
  }

  function applyBoardAndRender(){
    renderBoard();
    scoreEl.textContent = String(score);
    setMobileControlsVisibility(!gameOver);
  }

  function setMobileControlsVisibility(visible){
    if(window.innerWidth <= 720){
      mobileControls.style.display = visible ? 'flex' : 'none';
      mobileControls.setAttribute('aria-hidden', String(!visible));
    } else {
      mobileControls.style.display = 'none';
      mobileControls.setAttribute('aria-hidden', 'true');
    }
  }

  function keyHandler(e){
    if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)){
      e.preventDefault();
      handleMoveKey(e.key);
    }
  }
  function handleMoveKey(key){
    if(gameOver) return;
    let movedResult = null;
    if(key === 'ArrowLeft') movedResult = moveLeft();
    if(key === 'ArrowRight') movedResult = moveRight();
    if(key === 'ArrowUp') movedResult = moveUp();
    if(key === 'ArrowDown') movedResult = moveDown();
    if(movedResult && movedResult.moved){
    } else {

    }
  }

  function mobileBtnHandler(e){
    const btn = e.target.closest('button[data-dir]');
    if(!btn) return;
    const dir = btn.dataset.dir;
    if(gameOver) return;
    if(dir === 'up') moveUp();
    if(dir === 'down') moveDown();
    if(dir === 'left') moveLeft();
    if(dir === 'right') moveRight();
  }

  function addSwipeSupport(el){
    let startX=0, startY=0, moved=false;
    el.addEventListener('touchstart', (e) => {
      if(gameOver) return;
      const t = e.changedTouches[0];
      startX = t.clientX; startY = t.clientY; moved=false;
    }, {passive:true});
    el.addEventListener('touchmove', (e) => { moved=true; }, {passive:true});
    el.addEventListener('touchend', (e) => {
      if(gameOver) return;
      if(!moved) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - startX, dy = t.clientY - startY;
      if(Math.abs(dx) > Math.abs(dy)){
        if(dx > 30) moveRight();
        else if(dx < -30) moveLeft();
      } else {
        if(dy > 30) moveDown();
        else if(dy < -30) moveUp();
      }
    }, {passive:true});
  }

  function openLeaders(){
    renderLeaders();
    leaderModal.classList.remove('hidden');
    setMobileControlsVisibility(false);
  }
  function closeLeaders(){
    leaderModal.classList.add('hidden');
    setMobileControlsVisibility(!gameOver);
  }

  undoBtn.addEventListener('click', () => undo());
  restartBtn.addEventListener('click', () => {
    newGame();
    gameOverModal.classList.add('hidden');
    leaderModal.classList.add('hidden');
  });
  leaderBtn.addEventListener('click', () => openLeaders());
  mobileControls.addEventListener('click', mobileBtnHandler);

  saveScoreBtn.addEventListener('click', () => {
    const name = playerNameInput.value.trim() || '—';
    saveLeaderEntry(name, score);
    savedMsg.classList.remove('hidden');
    saveSection.classList.add('hidden');
    renderLeaders();
  });
  restartFromModal.addEventListener('click', () => {
    newGame();
    gameOverModal.classList.add('hidden');
  });
  closeModal.addEventListener('click', () => {
    gameOverModal.classList.add('hidden');
    setMobileControlsVisibility(!gameOver);
  });
  closeLeader.addEventListener('click', closeLeaders);
  clearLeaders.addEventListener('click', () => {
    localStorage.removeItem(LEAD_KEY);
    renderLeaders();
  });

  window.addEventListener('keydown', keyHandler);
  window.addEventListener('resize', () => setMobileControlsVisibility(!gameOver));

  leaderModal.addEventListener('click', (e) => {
    if(e.target === leaderModal) closeLeaders();
  });

  gameOverModal.addEventListener('click', (e) => {
    if(e.target === gameOverModal) {
      gameOverModal.classList.add('hidden');
      setMobileControlsVisibility(!gameOver);
    }
  });

  buildGrid();
  addSwipeSupport(gameEl);

  if(loadState()){
    applyBoardAndRender();
  } else {
    const initCount = Math.floor(Math.random()*(START_MAX-START_MIN+1)) + START_MIN;
    board = createEmptyBoard();
    spawnRandom(board, initCount);
    score = 0;
    saveState();
    renderBoard();
  }

  setMobileControlsVisibility(!gameOver);

  window._game2048 = {
    newGame,
    moveLeft, moveRight, moveUp, moveDown,
    getState: ()=>({board: cloneBoard(board), score, gameOver}),
    loadLeaders, saveLeaderEntry
  };

})();
