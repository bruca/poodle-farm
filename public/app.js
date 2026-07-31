const state = {
  coins: 140,
  crops: 4,
  feed: 2,
  animals: [
    { name: 'Poppy', type: 'Poodle', mood: 'Happy' },
    { name: 'Miso', type: 'Poodle', mood: 'Curious' },
  ],
  log: ['Welcome to your poodle farm.']
};

const refs = {
  coins: document.getElementById('coins'),
  crops: document.getElementById('crops'),
  feed: document.getElementById('feed'),
  animalList: document.getElementById('animal-list'),
  logList: document.getElementById('log-list')
};

function addLog(message) {
  state.log.unshift(message);
  if (state.log.length > 8) state.log.pop();
}

function render() {
  refs.coins.textContent = state.coins;
  refs.crops.textContent = state.crops;
  refs.feed.textContent = state.feed;

  refs.animalList.innerHTML = '';
  state.animals.forEach((animal) => {
    const card = document.createElement('article');
    card.className = 'animal-card';
    card.innerHTML = `<strong>${animal.name}</strong><div>${animal.type}</div><div>Mood: ${animal.mood}</div>`;
    refs.animalList.appendChild(card);
  });

  refs.logList.innerHTML = '';
  state.log.forEach((entry) => {
    const item = document.createElement('li');
    item.textContent = entry;
    refs.logList.appendChild(item);
  });
}

function performAction(action) {
  switch (action) {
    case 'plant':
      state.crops += 3;
      state.coins -= 10;
      addLog('You planted fresh crops.');
      break;
    case 'process':
      if (state.crops > 0) {
        state.crops -= 1;
        state.feed += 2;
        addLog('Crops became nutritious feed.');
      } else {
        addLog('No crops left to process.');
      }
      break;
    case 'breed':
      if (state.feed > 0 && state.animals.length >= 2) {
        state.feed -= 1;
        state.coins += 25;
        const parent = state.animals[0];
        state.animals.push({
          name: `${parent.name}Mix`,
          type: 'Purrdoodle',
          mood: 'Playful'
        });
        addLog('A new hybrid was born from your poodles.');
      } else {
        addLog('You need more feed and at least two animals to breed.');
      }
      break;
    case 'sell':
      if (state.animals.length > 0) {
        const sold = state.animals.shift();
        state.coins += 40;
        addLog(`Sold ${sold.name} to the market.`);
      } else {
        addLog('No animals are ready to sell.');
      }
      break;
    default:
      break;
  }
  render();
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

render();
