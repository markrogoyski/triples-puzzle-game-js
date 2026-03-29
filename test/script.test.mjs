import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createRequire } from 'module';

function setupDOM() {
  document.body.innerHTML = `
    <div id="cards-grid"></div>
    <div id="triples-table"></div>
    <div id="timer-display">00:00</div>
    <dialog id="game-complete">
      <p><span id="completion-text">You found all 6 triples in</span><span id="final-time"></span>!</p>
      <button id="new-game-complete-button">New Game</button>
    </dialog>
    <div id="game-toast" hidden></div>
    <button id="give-up-button">Give Up</button>
    <button id="new-game-button" style="display: none;">New Game</button>
    <div class="triples-section"><h2>Triples Found:</h2></div>
  `;
}

// Polyfill dialog methods for jsdom
if (typeof HTMLDialogElement !== 'undefined') {
  if (!HTMLDialogElement.prototype.showModal) {
    HTMLDialogElement.prototype.showModal = function() { this.setAttribute('open', ''); };
  }
  if (!HTMLDialogElement.prototype.close) {
    HTMLDialogElement.prototype.close = function() { this.removeAttribute('open'); };
  }
} else {
  // jsdom may not have HTMLDialogElement at all
  const dialog = document.createElement('dialog');
  const proto = Object.getPrototypeOf(dialog);
  if (!proto.showModal) {
    proto.showModal = function() { this.setAttribute('open', ''); };
  }
  if (!proto.close) {
    proto.close = function() { this.removeAttribute('open'); };
  }
}

// Load the CJS module
setupDOM();
const require = createRequire(import.meta.url);
const { TriplesGame } = require('../src/script.js');

async function createGame() {
  setupDOM();
  const game = new TriplesGame();
  await game.ready;
  return game;
}

function createCard(number, shape, shading, color) {
  return { number, shape, shading, color };
}

describe('TriplesGame', () => {
  let game;

  beforeEach(async () => {
    vi.useRealTimers();
    game = await createGame();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('generateDeck', () => {
    it('should generate 81 cards', () => {
      const deck = game.generateDeck();
      expect(deck).toHaveLength(81);
    });

    it('should have all unique cards', () => {
      const deck = game.generateDeck();
      const keys = deck.map(c => `${c.number}-${c.shape}-${c.shading}-${c.color}`);
      expect(new Set(keys).size).toBe(81);
    });

    it('should only contain valid property values', () => {
      const deck = game.generateDeck();
      for (const card of deck) {
        expect([1, 2, 3]).toContain(card.number);
        expect(['diamond', 'oval', 'squiggle']).toContain(card.shape);
        expect(['solid', 'striped', 'open']).toContain(card.shading);
        expect(['red', 'green', 'purple']).toContain(card.color);
      }
    });
  });

  describe('shuffleArray', () => {
    it('should return an array of the same length', () => {
      const arr = [1, 2, 3, 4, 5];
      const shuffled = game.shuffleArray(arr);
      expect(shuffled).toHaveLength(arr.length);
    });

    it('should contain the same elements', () => {
      const arr = [1, 2, 3, 4, 5];
      const shuffled = game.shuffleArray(arr);
      expect(shuffled.sort()).toEqual(arr.sort());
    });

    it('should not mutate the original array', () => {
      const arr = [1, 2, 3, 4, 5];
      const original = [...arr];
      game.shuffleArray(arr);
      expect(arr).toEqual(original);
    });
  });

  describe('isValidTriple', () => {
    it('should accept all-same on every feature', () => {
      const c1 = { number: 1, shape: 'diamond', shading: 'solid', color: 'red' };
      const c2 = { number: 1, shape: 'diamond', shading: 'solid', color: 'red' };
      const c3 = { number: 1, shape: 'diamond', shading: 'solid', color: 'red' };
      expect(game.isValidTriple(c1, c2, c3)).toBe(true);
    });

    it('should accept all-different on every feature', () => {
      const c1 = { number: 1, shape: 'diamond', shading: 'solid', color: 'red' };
      const c2 = { number: 2, shape: 'oval', shading: 'striped', color: 'green' };
      const c3 = { number: 3, shape: 'squiggle', shading: 'open', color: 'purple' };
      expect(game.isValidTriple(c1, c2, c3)).toBe(true);
    });

    it('should accept mixed all-same and all-different features', () => {
      const c1 = { number: 1, shape: 'diamond', shading: 'solid', color: 'red' };
      const c2 = { number: 1, shape: 'oval', shading: 'striped', color: 'red' };
      const c3 = { number: 1, shape: 'squiggle', shading: 'open', color: 'red' };
      expect(game.isValidTriple(c1, c2, c3)).toBe(true);
    });

    it('should reject when a feature has exactly 2 matching values', () => {
      const c1 = { number: 1, shape: 'diamond', shading: 'solid', color: 'red' };
      const c2 = { number: 1, shape: 'diamond', shading: 'solid', color: 'green' };
      const c3 = { number: 2, shape: 'diamond', shading: 'solid', color: 'red' };
      expect(game.isValidTriple(c1, c2, c3)).toBe(false);
    });

    it('should reject when color has 2 matching values', () => {
      const c1 = { number: 1, shape: 'diamond', shading: 'solid', color: 'red' };
      const c2 = { number: 2, shape: 'oval', shading: 'striped', color: 'red' };
      const c3 = { number: 3, shape: 'squiggle', shading: 'open', color: 'green' };
      expect(game.isValidTriple(c1, c2, c3)).toBe(false);
    });

    it('should list the invalid features for a non-triple', () => {
      const c1 = { number: 1, shape: 'diamond', shading: 'solid', color: 'red' };
      const c2 = { number: 1, shape: 'oval', shading: 'solid', color: 'red' };
      const c3 = { number: 2, shape: 'squiggle', shading: 'open', color: 'green' };
      expect(game.getInvalidFeatures(c1, c2, c3)).toEqual(['number', 'shading', 'color']);
    });

    it('should format an explanatory non-triple message', () => {
      const cards = [
        { number: 1, shape: 'diamond', shading: 'solid', color: 'red' },
        { number: 1, shape: 'oval', shading: 'solid', color: 'red' },
        { number: 2, shape: 'squiggle', shading: 'open', color: 'green' },
      ];
      expect(game.formatInvalidTripleMessage(cards)).toBe('Not a Triple — number, fill, and color don\'t match');
    });
  });

  describe('findAllTriplesForCards', () => {
    it('should find triples among given cards', () => {
      const cards = [
        { number: 1, shape: 'diamond', shading: 'solid', color: 'red' },
        { number: 2, shape: 'oval', shading: 'striped', color: 'green' },
        { number: 3, shape: 'squiggle', shading: 'open', color: 'purple' },
        { number: 1, shape: 'oval', shading: 'open', color: 'green' },
        { number: 2, shape: 'diamond', shading: 'solid', color: 'purple' },
        { number: 3, shape: 'oval', shading: 'solid', color: 'red' },
        { number: 1, shape: 'squiggle', shading: 'striped', color: 'purple' },
        { number: 2, shape: 'squiggle', shading: 'open', color: 'red' },
        { number: 3, shape: 'diamond', shading: 'striped', color: 'green' },
        { number: 1, shape: 'diamond', shading: 'open', color: 'purple' },
        { number: 2, shape: 'oval', shading: 'solid', color: 'red' },
        { number: 3, shape: 'squiggle', shading: 'striped', color: 'green' },
      ];

      const triples = game.findAllTriplesForCards(cards);
      expect(triples.length).toBeGreaterThan(0);
      for (const [i, j, k] of triples) {
        expect(i).toBeLessThan(j);
        expect(j).toBeLessThan(k);
        expect(game.isValidTriple(cards[i], cards[j], cards[k])).toBe(true);
      }
    });
  });

  describe('isTripleAlreadyFound', () => {
    it('should return false when no triples have been found', () => {
      game.foundTriples = [];
      const cards = [
        { number: 1, shape: 'diamond', shading: 'solid', color: 'red' },
        { number: 2, shape: 'oval', shading: 'striped', color: 'green' },
        { number: 3, shape: 'squiggle', shading: 'open', color: 'purple' },
      ];
      expect(game.isTripleAlreadyFound(cards)).toBe(false);
    });

    it('should return true for an already found triple', () => {
      const cards = [
        { number: 1, shape: 'diamond', shading: 'solid', color: 'red' },
        { number: 2, shape: 'oval', shading: 'striped', color: 'green' },
        { number: 3, shape: 'squiggle', shading: 'open', color: 'purple' },
      ];
      game.addFoundTriple(cards);
      expect(game.isTripleAlreadyFound(cards)).toBe(true);
    });

    it('should detect duplicates regardless of card order', () => {
      const c1 = { number: 1, shape: 'diamond', shading: 'solid', color: 'red' };
      const c2 = { number: 2, shape: 'oval', shading: 'striped', color: 'green' };
      const c3 = { number: 3, shape: 'squiggle', shading: 'open', color: 'purple' };
      game.addFoundTriple([c1, c2, c3]);
      expect(game.isTripleAlreadyFound([c3, c1, c2])).toBe(true);
    });
  });

  describe('selectRandomCards', () => {
    it('should return exactly 12 cards', () => {
      const cards = game.selectRandomCards();
      expect(cards).toHaveLength(12);
    });

    it('should return valid cards from the deck', () => {
      const cards = game.selectRandomCards();
      for (const card of cards) {
        expect(card).toHaveProperty('number');
        expect(card).toHaveProperty('shape');
        expect(card).toHaveProperty('shading');
        expect(card).toHaveProperty('color');
      }
    });
  });

  describe('getMissingTriples', () => {
    it('should return all triples when none have been found', () => {
      const missing = game.getMissingTriples();
      expect(missing).toHaveLength(game.allTriples.length);
    });

    it('should return fewer triples as triples are found', () => {
      const allTriples = game.findAllTriplesForCards(game.currentCards);
      if (allTriples.length === 0) return;

      const [i, j, k] = allTriples[0];
      game.addFoundTriple([game.currentCards[i], game.currentCards[j], game.currentCards[k]]);

      const missing = game.getMissingTriples();
      expect(missing).toHaveLength(allTriples.length - 1);
    });
  });

  describe('game initialization', () => {
    it('should have 12 current cards after init', () => {
      expect(game.currentCards).toHaveLength(12);
    });

    it('should start with no selected cards', () => {
      expect(game.selectedCards).toHaveLength(0);
    });

    it('should start with no found triples', () => {
      expect(game.foundTriples).toHaveLength(0);
    });

    it('should not be in give-up state', () => {
      expect(game.hasGivenUp).toBe(false);
    });

    it('should have a running timer', () => {
      expect(game.startTime).not.toBeNull();
      expect(game.timerInterval).not.toBeNull();
    });

    it('should toggle the pressed class on pointer interactions', () => {
      const card = game.elements.cardsGrid.querySelector('[data-index="0"]');

      card.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 }));
      expect(card.classList.contains('pressed')).toBe(true);

      card.dispatchEvent(new Event('pointerup', { bubbles: true }));
      expect(card.classList.contains('pressed')).toBe(false);
    });
  });

  describe('toast feedback', () => {
    it('should show and auto-dismiss a toast', () => {
      vi.useFakeTimers();

      game.showToast('Not a Triple');

      const toast = document.getElementById('game-toast');
      expect(toast.hidden).toBe(false);
      expect(toast.textContent).toBe('Not a Triple');
      expect(toast.classList.contains('visible')).toBe(true);

      vi.advanceTimersByTime(1500);

      expect(toast.hidden).toBe(true);
      expect(toast.textContent).toBe('');
    });

    it('should replace an existing toast message cleanly', () => {
      vi.useFakeTimers();

      game.showToast('Not a Triple');
      game.showToast('Already Found');

      const toast = document.getElementById('game-toast');
      expect(toast.textContent).toBe('Already Found');

      vi.advanceTimersByTime(1500);
      expect(toast.hidden).toBe(true);
    });

    it('should show an explanatory invalid-triple toast and clear selection immediately', () => {
      vi.useFakeTimers();
      game.currentCards = [
        createCard(1, 'diamond', 'solid', 'red'),
        createCard(1, 'oval', 'solid', 'red'),
        createCard(2, 'squiggle', 'open', 'green'),
      ];
      game.renderCards();

      game.handleCardClick(0);
      game.handleCardClick(1);
      game.handleCardClick(2);

      const toast = document.getElementById('game-toast');
      expect(toast.textContent).toBe('Not a Triple — number, fill, and color don\'t match');
      expect(game.selectedCards).toHaveLength(0);
      expect(game.elements.cardsGrid.querySelector('[data-index="0"]').classList.contains('selected')).toBe(false);

      vi.advanceTimersByTime(2600);
      expect(toast.hidden).toBe(true);
    });

    it('should show duplicate feedback, pulse the found row, and clear selection immediately', () => {
      vi.useFakeTimers();
      const foundTriple = game.allTriples[0];
      const foundCards = foundTriple.map(index => game.currentCards[index]);
      game.addFoundTriple(foundCards);
      game.renderTriplesTable();

      game.handleCardClick(foundTriple[0]);
      game.handleCardClick(foundTriple[1]);
      game.handleCardClick(foundTriple[2]);

      const toast = document.getElementById('game-toast');
      expect(toast.textContent).toBe('Already Found');
      expect(game.selectedCards).toHaveLength(0);
      expect(game.elements.triplesTable.children[0].classList.contains('duplicate-flash')).toBe(true);

      vi.advanceTimersByTime(600);
      expect(game.elements.triplesTable.children[0].classList.contains('duplicate-flash')).toBe(false);

      vi.advanceTimersByTime(900);
      expect(toast.hidden).toBe(true);
    });

    it('should dismiss the toast early when a card is clicked', () => {
      vi.useFakeTimers();
      game.showToast('Not a Triple');

      const toast = document.getElementById('game-toast');
      expect(toast.hidden).toBe(false);

      game.handleCardClick(0);
      expect(toast.hidden).toBe(true);
      expect(game.selectedCards).toHaveLength(1);
    });
  });

  describe('generateValidPuzzle', () => {
    it('should reset the game to a fresh state', async () => {
      game.foundTriples = [[{}, {}, {}]];
      game.hasGivenUp = true;
      await game.generateValidPuzzle();
      expect(game.foundTriples).toHaveLength(0);
      expect(game.hasGivenUp).toBe(false);
      expect(game.currentCards).toHaveLength(12);
    });

    it('should fall back to generateAcceptablePuzzle when no six-triple puzzle is found', async () => {
      const selectRandomCardsSpy = vi.spyOn(game, 'selectRandomCards').mockReturnValue(game.currentCards);
      const findAllTriplesSpy = vi.spyOn(game, 'findAllTriplesForCards').mockReturnValue([]);
      const fallbackSpy = vi.spyOn(game, 'generateAcceptablePuzzle').mockImplementation(async () => {});

      await game.generateValidPuzzle();

      expect(selectRandomCardsSpy).toHaveBeenCalledTimes(1000);
      expect(findAllTriplesSpy).toHaveBeenCalledTimes(1000);
      expect(fallbackSpy).toHaveBeenCalledTimes(1);
    });
  });

  describe('ensureStripePattern', () => {
    it('should create a shared SVG defs container on first call', () => {
      const existing = document.getElementById('svg-pattern-defs');
      if (existing) existing.remove();

      game.ensureStripePattern('stripes-red', '#dc3545');
      const sprite = document.getElementById('svg-pattern-defs');
      expect(sprite).not.toBeNull();
      expect(sprite.querySelector('defs')).not.toBeNull();
      expect(document.getElementById('stripes-red')).not.toBeNull();
    });

    it('should reuse the existing container for additional patterns', () => {
      const existing = document.getElementById('svg-pattern-defs');
      if (existing) existing.remove();

      game.ensureStripePattern('stripes-red', '#dc3545');
      game.ensureStripePattern('stripes-green', '#28a745');

      const sprites = document.querySelectorAll('#svg-pattern-defs');
      expect(sprites).toHaveLength(1);
      expect(document.getElementById('stripes-red')).not.toBeNull();
      expect(document.getElementById('stripes-green')).not.toBeNull();
    });

    it('should not duplicate an existing pattern', () => {
      const existing = document.getElementById('svg-pattern-defs');
      if (existing) existing.remove();

      game.ensureStripePattern('stripes-purple', '#6f42c1');
      game.ensureStripePattern('stripes-purple', '#6f42c1');

      const defs = document.querySelector('#svg-pattern-defs defs');
      const patterns = defs.querySelectorAll('#stripes-purple');
      expect(patterns).toHaveLength(1);
    });
  });

  describe('formatElapsedTime', () => {
    it('should format zero milliseconds as 00:00', () => {
      expect(game.formatElapsedTime(0)).toBe('00:00');
    });

    it('should format seconds correctly', () => {
      expect(game.formatElapsedTime(5000)).toBe('00:05');
      expect(game.formatElapsedTime(59000)).toBe('00:59');
    });

    it('should format minutes and seconds', () => {
      expect(game.formatElapsedTime(61000)).toBe('01:01');
      expect(game.formatElapsedTime(600000)).toBe('10:00');
    });

    it('should pad single digits with leading zeros', () => {
      expect(game.formatElapsedTime(62000)).toBe('01:02');
    });

    it('should truncate sub-second precision', () => {
      expect(game.formatElapsedTime(1500)).toBe('00:01');
      expect(game.formatElapsedTime(1999)).toBe('00:01');
    });
  });

  describe('giveUp', () => {
    it('should mark hasGivenUp as true', () => {
      game.giveUp();
      expect(game.hasGivenUp).toBe(true);
    });

    it('should stop the timer', () => {
      expect(game.timerInterval).not.toBeNull();
      game.giveUp();
      expect(game.timerInterval).toBeNull();
    });

    it('should disable the give-up button and show new game button', () => {
      game.giveUp();
      expect(document.getElementById('give-up-button').disabled).toBe(true);
      expect(document.getElementById('give-up-button').textContent).toBe('Game Over');
      expect(document.getElementById('new-game-button').style.display).toBe('block');
    });

    it('should be idempotent (calling twice does not error)', () => {
      game.giveUp();
      expect(() => game.giveUp()).not.toThrow();
      expect(game.hasGivenUp).toBe(true);
    });

    it('should clear any active selection', () => {
      // Select some cards first
      game.handleCardClick(0);
      game.handleCardClick(1);
      expect(game.selectedCards).toHaveLength(2);
      game.giveUp();
      expect(game.selectedCards).toHaveLength(0);
    });

    it('should reveal missing triples in the table and update the header suffix', () => {
      const [i, j, k] = game.allTriples[0];
      game.addFoundTriple([game.currentCards[i], game.currentCards[j], game.currentCards[k]]);

      game.giveUp();

      const missingCells = document.querySelectorAll('.triple-cell.missing');
      const filledCells = document.querySelectorAll('.triple-cell.filled');
      expect(filledCells).toHaveLength(3);
      expect(missingCells.length).toBe((game.totalTriples - 1) * 3);
      expect(document.querySelector('.triples-section h2').textContent).toContain('(Gave Up)');
    });

    it('should ignore further card clicks after giving up', () => {
      game.giveUp();
      game.handleCardClick(0);
      expect(game.selectedCards).toHaveLength(0);
    });
  });

  describe('generateAcceptablePuzzle', () => {
    it('should produce a valid puzzle with cards and triples', async () => {
      await game.generateAcceptablePuzzle(game.generationId);
      expect(game.currentCards).toHaveLength(12);
      expect(game.allTriples.length).toBeGreaterThan(0);
      expect(game.totalTriples).toBe(game.allTriples.length);
    });

    it('should reset game state', async () => {
      game.foundTriples = [[{}, {}, {}]];
      game.foundTripleKeys = new Set();
      game.hasGivenUp = true;
      await game.generateAcceptablePuzzle(game.generationId);
      expect(game.foundTriples).toHaveLength(0);
      expect(game.hasGivenUp).toBe(false);
    });

    it('should produce triples that are all valid', async () => {
      await game.generateAcceptablePuzzle(game.generationId);
      for (const [i, j, k] of game.allTriples) {
        expect(game.isValidTriple(
          game.currentCards[i],
          game.currentCards[j],
          game.currentCards[k]
        )).toBe(true);
      }
    });

    it('should use the fallback cards when no acceptable puzzle is found during sampling', async () => {
      const fallbackCards = game.deck.slice(0, 12);
      vi.spyOn(game, 'selectRandomCards').mockReturnValue(fallbackCards);
      let callCount = 0;
      const fallbackSets = [[0, 1, 2]];
      const findAllTriplesSpy = vi.spyOn(game, 'findAllTriplesForCards').mockImplementation(() => {
        callCount++;
        return callCount <= 100 ? [] : fallbackSets;
      });
      const applyPuzzleSpy = vi.spyOn(game, 'applyPuzzle').mockImplementation(() => {});

      await game.generateAcceptablePuzzle(game.generationId);

      expect(findAllTriplesSpy).toHaveBeenCalledTimes(101);
      expect(applyPuzzleSpy).toHaveBeenCalledWith(fallbackCards, fallbackSets);
    });

    it('should not apply puzzle if generation is stale', async () => {
      const applyPuzzleSpy = vi.spyOn(game, 'applyPuzzle');
      const staleGeneration = game.generationId;
      game.generationId++; // simulate a newer generation starting

      await game.generateAcceptablePuzzle(staleGeneration);

      expect(applyPuzzleSpy).not.toHaveBeenCalled();
    });
  });

  describe('updateTriplesHeader', () => {
    it('should show found/total count', () => {
      game.updateTriplesHeader();
      const header = document.querySelector('.triples-section h2');
      expect(header.textContent).toBe(`Triples Found: 0/${game.totalTriples}`);
    });

    it('should show gave-up suffix when player gave up', () => {
      game.hasGivenUp = true;
      game.updateTriplesHeader();
      const header = document.querySelector('.triples-section h2');
      expect(header.textContent).toContain('(Gave Up)');
    });
  });

  describe('timer and completion flows', () => {
    it('should update the timer display as time passes', async () => {
      game = await createGame();
      vi.useFakeTimers({ shouldAdvanceTime: false });

      // Restart the timer under fake timers
      clearInterval(game.timerInterval);
      game.startTime = Date.now();
      game.timerInterval = setInterval(() => {
          game.elements.timerDisplay.textContent = game.formatElapsedTime(Date.now() - game.startTime);
      }, 1000);

      vi.advanceTimersByTime(1000);
      expect(document.getElementById('timer-display').textContent).toBe('00:01');

      vi.advanceTimersByTime(61000);
      expect(document.getElementById('timer-display').textContent).toBe('01:02');
    });

    it('should show the completion panel with the final time', async () => {
      game = await createGame();
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-03-28T12:00:00Z'));
      game.startTime = Date.now() - 62000;
      game.totalTriples = 5;

      game.gameComplete();

      expect(document.getElementById('game-complete').hasAttribute('open')).toBe(true);
      expect(document.getElementById('completion-text').textContent).toBe('You found all 5 triples in ');
      expect(document.getElementById('final-time').textContent).toBe('01:02');
    });

    it('should ignore further card clicks after all triples are found', () => {
      game.foundTriples = new Array(game.totalTriples).fill([]);
      game.handleCardClick(0);
      expect(game.selectedCards).toHaveLength(0);
    });
  });

  describe('overlapping New Game clicks', () => {
    it('should discard the first generation when a second starts before it finishes', async () => {
      const applyPuzzleSpy = vi.spyOn(game, 'applyPuzzle');

      // Make the first generation's first chunk find no 6-triple puzzles, forcing it to yield
      let callCount = 0;
      vi.spyOn(game, 'findAllTriplesForCards').mockImplementation(() => {
        callCount++;
        // First 50 calls (gen1's first chunk): return non-6 so gen1 must yield
        if (callCount <= 50) return [[0, 1, 2]];
        // After gen1 yields, gen2 starts and finds 6 triples immediately
        return [[0, 1, 2], [3, 4, 5], [6, 7, 8], [9, 10, 11], [0, 3, 6], [1, 4, 7]];
      });
      vi.spyOn(game, 'selectRandomCards').mockReturnValue(game.currentCards);

      // Fire two generations without awaiting the first
      const first = game.generateValidPuzzle();
      const second = game.generateValidPuzzle();

      await first;
      await second;

      // Only the second generation should have applied (gen1 bailed out after seeing generationId changed)
      expect(applyPuzzleSpy).toHaveBeenCalledTimes(1);
    });

    it('should not leak timer intervals on rapid New Game clicks', async () => {
      // Record the timer after initial game setup
      const originalInterval = game.timerInterval;
      expect(originalInterval).not.toBeNull();

      // Fire three overlapping generations
      const p1 = game.generateValidPuzzle();
      const p2 = game.generateValidPuzzle();
      const p3 = game.generateValidPuzzle();

      await p1;
      await p2;
      await p3;

      // Should have exactly one active timer (from the last generation)
      expect(game.timerInterval).not.toBeNull();

      // The final timer should be different from the original
      expect(game.timerInterval).not.toBe(originalInterval);
    });
  });

  describe('stale triple-found callback after new game', () => {
    it('should not paint a stale found-triple row into the new game table', async () => {
      vi.useFakeTimers();

      // Find a valid triple in the current game
      const [i, j, k] = game.allTriples[0];
      game.handleCardClick(i);
      game.handleCardClick(j);
      game.handleCardClick(k);

      // The triple-found callback is now pending (600ms)
      expect(game.foundTriples).toHaveLength(1);

      // Start a new game before the callback fires
      vi.useRealTimers();
      await game.generateValidPuzzle();
      vi.useFakeTimers();

      // The new game should have an empty triples table
      expect(game.foundTriples).toHaveLength(0);

      // Fire the stale callback
      vi.advanceTimersByTime(600);

      // The new game's table should still be clean — no filled cells
      const filledCells = document.querySelectorAll('.triple-cell.filled');
      expect(filledCells).toHaveLength(0);
    });
  });

  describe('applyPuzzle', () => {
    it('should clear stale toast state and restore active controls', () => {
      game.showToast('Already Found');
      game.syncControls(true);
      game.elements.gameComplete.showModal();
      const cards = game.deck.slice(0, 12);
      const triples = [[0, 1, 2]];

      game.applyPuzzle(cards, triples);

      expect(document.getElementById('game-toast').hidden).toBe(true);
      expect(document.getElementById('game-toast').textContent).toBe('');
      expect(document.getElementById('give-up-button').disabled).toBe(false);
      expect(document.getElementById('give-up-button').textContent).toBe('Give Up');
      expect(document.getElementById('new-game-button').style.display).toBe('none');
      expect(document.getElementById('game-complete').hasAttribute('open')).toBe(false);
    });
  });

  describe('finding a valid triple', () => {
    it('should update foundTriples and fill the table row after animation delay', () => {
      vi.useFakeTimers();

      const [i, j, k] = game.allTriples[0];
      game.handleCardClick(i);
      game.handleCardClick(j);
      game.handleCardClick(k);

      expect(game.foundTriples).toHaveLength(1);
      expect(game.selectedCards).toHaveLength(0);

      // Cards should have triple-found class during animation
      const cardEl = game.elements.cardsGrid.querySelector(`[data-index="${i}"]`);
      expect(cardEl.classList.contains('triple-found')).toBe(true);

      // After 600ms, the table row should be filled
      vi.advanceTimersByTime(600);
      expect(cardEl.classList.contains('triple-found')).toBe(false);
      const filledCells = document.querySelectorAll('.triple-cell.filled');
      expect(filledCells).toHaveLength(3);
      expect(document.querySelector('.triples-section h2').textContent).toContain('1/');
    });
  });

  describe('card selection toggle', () => {
    it('should select and deselect cards on repeated clicks', () => {
      game.handleCardClick(0);
      expect(game.selectedCards).toEqual([0]);
      expect(game.elements.cardsGrid.querySelector('[data-index="0"]').classList.contains('selected')).toBe(true);

      game.handleCardClick(0);
      expect(game.selectedCards).toEqual([]);
      expect(game.elements.cardsGrid.querySelector('[data-index="0"]').classList.contains('selected')).toBe(false);
    });

    it('should allow selecting up to 2 cards before auto-validation on the 3rd', () => {
      game.handleCardClick(0);
      game.handleCardClick(1);
      expect(game.selectedCards).toHaveLength(2);
    });
  });

  describe('keyboard navigation', () => {
    it('should select a card with Enter key', () => {
      const card = game.elements.cardsGrid.querySelector('[data-index="0"]');
      card.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      expect(game.selectedCards).toEqual([0]);
    });

    it('should select a card with Space key', () => {
      const card = game.elements.cardsGrid.querySelector('[data-index="0"]');
      card.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));
      expect(game.selectedCards).toEqual([0]);
    });
  });

  describe('describeCard', () => {
    it('should describe a singular card', () => {
      expect(game.describeCard({ number: 1, shape: 'diamond', shading: 'solid', color: 'red' }))
        .toBe('1 red solid diamond');
    });

    it('should pluralize for multiple shapes', () => {
      expect(game.describeCard({ number: 2, shape: 'oval', shading: 'striped', color: 'green' }))
        .toBe('2 green striped ovals');
      expect(game.describeCard({ number: 3, shape: 'squiggle', shading: 'open', color: 'purple' }))
        .toBe('3 purple open squiggles');
    });
  });

  describe('formatElapsedTime with hours', () => {
    it('should format times over an hour', () => {
      expect(game.formatElapsedTime(3661000)).toBe('1:01:01');
      expect(game.formatElapsedTime(7200000)).toBe('2:00:00');
    });
  });

  describe('toast long class', () => {
    it('should add long class for durations over 1500ms', () => {
      vi.useFakeTimers();
      game.showToast('msg', 2600);
      expect(game.elements.toast.classList.contains('long')).toBe(true);

      vi.advanceTimersByTime(2600);
      expect(game.elements.toast.classList.contains('long')).toBe(false);
    });

    it('should not add long class for default duration', () => {
      vi.useFakeTimers();
      game.showToast('msg');
      expect(game.elements.toast.classList.contains('long')).toBe(false);
    });
  });

  describe('full game completion', () => {
    it('should open the completion dialog after finding all triples', () => {
      vi.useFakeTimers();

      // Find all triples
      for (const [i, j, k] of game.allTriples) {
        game.handleCardClick(i);
        game.handleCardClick(j);
        game.handleCardClick(k);
        vi.advanceTimersByTime(600);
      }

      expect(game.foundTriples).toHaveLength(game.totalTriples);
      expect(document.getElementById('game-complete').hasAttribute('open')).toBe(true);
      expect(game.timerInterval).toBeNull();
    });
  });

  describe('giveUp clears toast', () => {
    it('should dismiss an active toast when giving up', () => {
      vi.useFakeTimers();
      game.showToast('Not a Triple', 2600);
      expect(game.elements.toast.hidden).toBe(false);

      game.giveUp();
      expect(game.elements.toast.hidden).toBe(true);
      expect(game.feedbackTimeout).toBeNull();
    });
  });
});
