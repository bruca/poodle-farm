const refs = {
  coins: document.getElementById('coins'),
  crops: document.getElementById('crops'),
  feed: document.getElementById('feed'),
  animalList: document.getElementById('animal-list'),
  logList: document.getElementById('log-list')
};

let state = {
  coins: 140,
  crops: 4,
  feed: 2,
  animals: [],
  log: ['Welcome to your poodle farm.']
};

async function loadState() {
  const response = await fetch('/api/farm/state');
  const payload = await response.json();
  state = payload.state;
  render();
}

async function performAction(action) {
  const response = await fetch('/api/farm/actions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action })
  });
  const payload = await response.json();
  state = payload.state;
  render();
}

function render() {
  refs.coins.textContent = state.coins;
  refs.crops.textContent = state.crops;
  refs.feed.textContent = state.feed;

  refs.animalList.innerHTML = '';
  state.animals.forEach((animal) => {
    const card = document.createElement('article');
    card.className = 'animal-card';
    card.innerHTML = `<strong>${animal.name}</strong><div>${animal.type}</div><div>Mood: ${animal.mood}</div><div>Rarity: ${animal.rarity}</div>`;
    refs.animalList.appendChild(card);
  });

  refs.logList.innerHTML = '';
  state.log.forEach((entry) => {
    const item = document.createElement('li');
    item.textContent = entry;
    refs.logList.appendChild(item);
  });
}

document.querySelectorAll('[data-action]').forEach((button) => {
  button.addEventListener('click', () => performAction(button.dataset.action));
});

document.addEventListener('keydown', (event) => {
  const map = { '1': 'plant', '2': 'process', '3': 'breed', '4': 'sell' };
  if (map[event.key]) {
    event.preventDefault();
    performAction(map[event.key]);
  }
});

loadState();
// FRONTEND AGENT NOTE: Add a small welcome message to the farm UI
