const defaultState = {
  coins: 140,
  crops: 4,
  feed: 2,
  animals: [
    { id: 1, name: 'Poppy', type: 'Poodle', mood: 'Happy', rarity: 'common' },
    { id: 2, name: 'Miso', type: 'Poodle', mood: 'Curious', rarity: 'common' }
  ],
  log: ['Welcome to your poodle farm.']
};

function applyAction(state, action) {
  const nextState = JSON.parse(JSON.stringify(state));

  switch (action) {
    case 'plant':
      nextState.crops += 3;
      nextState.coins -= 10;
      nextState.log.unshift('You planted fresh crops.');
      break;
    case 'process':
      if (nextState.crops > 0) {
        nextState.crops -= 1;
        nextState.feed += 2;
        nextState.log.unshift('Crops were turned into nutritious feed.');
      } else {
        nextState.log.unshift('No crops left to process.');
      }
      break;
    case 'breed':
      if (nextState.feed > 0 && nextState.animals.length >= 2) {
        nextState.feed -= 1;
        nextState.coins += 25;
        const parent = nextState.animals[0];
        nextState.animals.push({
          id: Date.now(),
          name: `${parent.name}Mix`,
          type: 'Purrdoodle',
          mood: 'Playful',
          rarity: 'rare'
        });
        nextState.log.unshift('A new hybrid was born from your poodles.');
      } else {
        nextState.log.unshift('You need more feed and at least two animals to breed.');
      }
      break;
    case 'sell':
      if (nextState.animals.length > 0) {
        const sold = nextState.animals.shift();
        nextState.coins += 40;
        nextState.log.unshift(`Sold ${sold.name} to the market.`);
      } else {
        nextState.log.unshift('No animals are ready to sell.');
      }
      break;
    default:
      nextState.log.unshift('Unknown action.');
  }

  if (nextState.log.length > 8) {
    nextState.log.pop();
  }

  return nextState;
}

module.exports = { defaultState, applyAction };
