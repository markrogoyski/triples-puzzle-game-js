const COLOR_HEX = {
    'red': '#dc3545',
    'green': '#28a745',
    'purple': '#6f42c1'
};

let game;

class TriplesGame {
    constructor() {
        this.deck = this.generateDeck();
        this.currentCards = [];
        this.allTriples = [];
        this.totalTriples = 0;
        this.selectedCards = [];
        this.foundTriples = [];
        this.foundTripleKeys = new Set();
        this.startTime = null;
        this.timerInterval = null;
        this.feedbackTimeout = null;
        this.hasGivenUp = false;
        this.generationId = 0;
        this.elements = this.getElements();
        this.bindGlobalListeners();

        this.ready = this.generateValidPuzzle();
    }

    getElements() {
        return {
            cardsGrid: document.getElementById('cards-grid'),
            triplesTable: document.getElementById('triples-table'),
            timerDisplay: document.getElementById('timer-display'),
            gameComplete: document.getElementById('game-complete'),
            completionText: document.getElementById('completion-text'),
            finalTime: document.getElementById('final-time'),
            toast: document.getElementById('game-toast'),
            giveUpButton: document.getElementById('give-up-button'),
            newGameButton: document.getElementById('new-game-button'),
            triplesHeader: document.querySelector('.triples-section h2')
        };
    }

    bindGlobalListeners() {
        this.elements.giveUpButton.addEventListener('click', () => this.giveUp());
        this.elements.newGameButton.addEventListener('click', () => this.generateValidPuzzle());
        document.getElementById('new-game-complete-button').addEventListener('click', () => this.generateValidPuzzle());
        document.addEventListener('keydown', (e) => {
            const arrowKeys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
            if (arrowKeys.includes(e.key) && !this.elements.cardsGrid.contains(document.activeElement)) {
                e.preventDefault();
                this.focusFirstCard();
            }
        }, true);

        const grid = this.elements.cardsGrid;

        grid.addEventListener('click', (e) => {
            const card = e.target.closest('.card');
            if (card) this.handleCardClick(parseInt(card.dataset.index, 10));
        });

        grid.addEventListener('pointerdown', (e) => {
            const card = e.target.closest('.card');
            if (card && e.button === 0) {
                card.classList.add('pressed');
            }
        });

        for (const event of ['pointerup', 'pointercancel']) {
            grid.addEventListener(event, (e) => {
                const card = e.target.closest('.card');
                if (card) card.classList.remove('pressed');
            });
        }

        grid.addEventListener('pointerout', (e) => {
            const card = e.target.closest('.card');
            if (card && card.classList.contains('pressed') &&
                (!e.relatedTarget || !card.contains(e.relatedTarget))) {
                card.classList.remove('pressed');
            }
        });

        grid.addEventListener('keydown', (e) => {
            const card = e.target.closest('.card');
            if (card) this.handleCardKeydown(e, parseInt(card.dataset.index, 10));
        });
    }

    generateDeck() {
        const deck = [];
        const numbers = [1, 2, 3];
        const shapes = ['diamond', 'oval', 'squiggle'];
        const shadings = ['solid', 'striped', 'open'];
        const colors = ['red', 'green', 'purple'];
        
        for (const number of numbers) {
            for (const shape of shapes) {
                for (const shading of shadings) {
                    for (const color of colors) {
                        deck.push({ number, shape, shading, color });
                    }
                }
            }
        }
        
        return deck;
    }
    
    shuffleArray(array) {
        const shuffled = [...array];
        for (let i = shuffled.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
        }
        return shuffled;
    }
    
    selectRandomCards() {
        const shuffled = this.shuffleArray(this.deck);
        return shuffled.slice(0, 12);
    }

    getCardKey(card) {
        return `${card.number}-${card.shape}-${card.shading}-${card.color}`;
    }

    getTripleKey(cards) {
        return cards
            .map(card => this.getCardKey(card))
            .sort()
            .join('|');
    }
    
    isValidTriple(card1, card2, card3) {
        const features = ['number', 'shape', 'shading', 'color'];
        for (const feature of features) {
            const values = [card1[feature], card2[feature], card3[feature]];
            const uniqueValues = new Set(values);
            if (uniqueValues.size !== 1 && uniqueValues.size !== 3) {
                return false;
            }
        }
        return true;
    }

    getInvalidFeatures(card1, card2, card3) {
        const features = ['number', 'shape', 'shading', 'color'];
        return features.filter(feature => {
            const values = [card1[feature], card2[feature], card3[feature]];
            const uniqueValues = new Set(values);
            return uniqueValues.size !== 1 && uniqueValues.size !== 3;
        });
    }

    formatInvalidTripleMessage(cards) {
        const featureLabels = {
            number: 'number',
            shape: 'shape',
            shading: 'fill',
            color: 'color'
        };
        const invalidFeatures = this.getInvalidFeatures(...cards).map(feature => featureLabels[feature]);

        if (invalidFeatures.length === 1) {
            return `Not a Triple — ${invalidFeatures[0]} doesn't match`;
        }

        if (invalidFeatures.length === 2) {
            return `Not a Triple — ${invalidFeatures[0]} and ${invalidFeatures[1]} don't match`;
        }

        const lastFeature = invalidFeatures.at(-1);
        const leadingFeatures = invalidFeatures.slice(0, -1).join(', ');
        return `Not a Triple — ${leadingFeatures}, and ${lastFeature} don't match`;
    }
    
    isTripleAlreadyFound(cards) {
        return this.foundTripleKeys.has(this.getTripleKey(cards));
    }

    addFoundTriple(cards) {
        this.foundTriples.push(cards);
        this.foundTripleKeys.add(this.getTripleKey(cards));
    }

    createCardElement(card, index) {
        const cardElement = document.createElement('div');
        cardElement.className = 'card';
        cardElement.dataset.index = index;
        cardElement.setAttribute('tabindex', '0');
        cardElement.setAttribute('role', 'button');
        cardElement.setAttribute('aria-label', this.describeCard(card));

        cardElement.appendChild(this.createCardContent(card, '44', '66'));

        return cardElement;
    }

    describeCard(card) {
        return `${card.number} ${card.color} ${card.shading} ${card.shape}${card.number > 1 ? 's' : ''}`;
    }

    handleCardKeydown(e, index) {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            this.handleCardClick(index);
            return;
        }

        const arrows = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
        if (!arrows.includes(e.key)) return;
        e.preventDefault();

        const cols = this.getGridColumns();
        const total = this.currentCards.length;
        let next = index;

        switch (e.key) {
            case 'ArrowRight': next = (index + 1) % total; break;
            case 'ArrowLeft':  next = (index - 1 + total) % total; break;
            case 'ArrowDown':  next = (index + cols) % total; break;
            case 'ArrowUp':    next = (index - cols + total) % total; break;
        }

        const nextCard = this.elements.cardsGrid.querySelector(`[data-index="${next}"]`);
        if (nextCard) nextCard.focus();
    }

    focusFirstCard() {
        const first = this.elements.cardsGrid.querySelector('[data-index="0"]');
        if (first) first.focus();
    }

    getGridColumns() {
        const style = window.getComputedStyle(this.elements.cardsGrid);
        return style.getPropertyValue('grid-template-columns').split(' ').length;
    }

    createCardContent(card, width, height) {
        const cardContent = document.createElement('div');
        cardContent.className = 'card-content';

        for (let i = 0; i < card.number; i++) {
            const shapeElement = this.createSVGShape(card.shape, card.shading, card.color);
            shapeElement.setAttribute('width', width);
            shapeElement.setAttribute('height', height);
            cardContent.appendChild(shapeElement);
        }

        return cardContent;
    }
    
    createSVGShape(shape, shading, color) {
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('viewBox', '0 0 20 30');
        
        const fill = COLOR_HEX[color];
        let pathData = '';
        
        switch(shape) {
            case 'diamond':
                pathData = 'M10 2 L18 15 L10 28 L2 15 Z';
                break;
            case 'oval':
                pathData = 'M10 2 C14 2 18 7 18 15 C18 23 14 28 10 28 C6 28 2 23 2 15 C2 7 6 2 10 2 Z';
                break;
            case 'squiggle':
                pathData = 'm 9,1 c 20,2 3,17 6,21 s 5,5 4,6 s -11,3 -15,-2 c -3.5,-4 4,-10 4,-13 c 0.5,-4 -0.5,-6 -2.5,-7.5 c -7,-2.5 3,-5 3.5,-4.5z';
                break;
        }
        
        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', pathData);
        
        switch(shading) {
            case 'solid':
                path.setAttribute('fill', fill);
                path.setAttribute('stroke', 'none');
                break;
            case 'open':
                path.setAttribute('fill', 'none');
                path.setAttribute('stroke', fill);
                path.setAttribute('stroke-width', '2');
                break;
            case 'striped':
                const patternId = `stripes-${color}`;

                this.ensureStripePattern(patternId, fill);
                path.setAttribute('fill', `url(#${patternId})`);
                path.setAttribute('stroke', fill);
                path.setAttribute('stroke-width', '1');
                break;
        }
        
        svg.appendChild(path);
        return svg;
    }
    
    renderCards() {
        this.elements.cardsGrid.innerHTML = '';
        
        this.currentCards.forEach((card, index) => {
            const cardElement = this.createCardElement(card, index);
            this.elements.cardsGrid.appendChild(cardElement);
        });
    }
    
    renderTriplesTable() {
        this.elements.triplesTable.innerHTML = '';
        
        const maxRows = Math.max(6, this.totalTriples);
        
        // Always start with the found triples in their original order
        let triplesToShow = [...this.foundTriples];
        
        // If player gave up, add the missing triples
        if (this.hasGivenUp) {
            const missingTriples = this.getMissingTriples();
            triplesToShow = [...this.foundTriples, ...missingTriples];
        }
        
        for (let row = 0; row < maxRows; row++) {
            for (let col = 0; col < 3; col++) {
                const cell = document.createElement('div');
                cell.className = 'triple-cell';
                
                if (row < triplesToShow.length) {
                    cell.appendChild(this.createCardContent(triplesToShow[row][col], '16', '24'));
                    cell.classList.add(row < this.foundTriples.length ? 'filled' : 'missing');
                }
                
                this.elements.triplesTable.appendChild(cell);
            }
        }
    }

    fillTripleRow(rowIndex, cards) {
        const startCell = rowIndex * 3;
        for (let col = 0; col < 3; col++) {
            const cell = this.elements.triplesTable.children[startCell + col];
            if (!cell) continue;
            cell.innerHTML = '';
            cell.appendChild(this.createCardContent(cards[col], '16', '24'));
            cell.classList.add('filled');
        }
    }

    updateTriplesHeader() {
        if (this.elements.triplesHeader) {
            const suffix = this.hasGivenUp ? ' (Gave Up)' : '';
            this.elements.triplesHeader.textContent = `Triples Found: ${this.foundTriples.length}/${this.totalTriples}${suffix}`;
        }
    }
    
    handleCardClick(index) {
        if (this.hasGivenUp) return;
        if (this.foundTriples.length === this.totalTriples) return;
        if (this.feedbackTimeout) this.clearToast();
        
        const cardElement = this.elements.cardsGrid.querySelector(`[data-index="${index}"]`);

        if (this.selectedCards.includes(index)) {
            this.selectedCards = this.selectedCards.filter(i => i !== index);
            cardElement.classList.remove('selected');
        } else if (this.selectedCards.length < 3) {
            this.selectedCards.push(index);
            cardElement.classList.add('selected');

            if (this.selectedCards.length === 3) {
                this.checkSelectedTriple();
            }
        }
    }
    
    checkSelectedTriple() {
        const [i, j, k] = this.selectedCards;
        const cards = [this.currentCards[i], this.currentCards[j], this.currentCards[k]];
        
        if (this.isValidTriple(...cards)) {
            if (this.isTripleAlreadyFound(cards)) {
                this.showDuplicateTripleFeedback(cards);
            } else {
                this.addFoundTriple(cards);
                const tripleIndex = this.foundTriples.length - 1;
                const cardElements = this.selectedCards.map(index =>
                    this.elements.cardsGrid.querySelector(`[data-index="${index}"]`)
                );
                cardElements.forEach(el => {
                    el.classList.remove('selected');
                    el.classList.add('triple-found');
                });

                this.selectedCards = [];

                const generation = this.generationId;
                window.setTimeout(() => {
                    if (this.generationId !== generation) return;
                    cardElements.forEach(el => el.classList.remove('triple-found'));
                    this.fillTripleRow(tripleIndex, cards);
                    this.updateTriplesHeader();

                    if (this.foundTriples.length === this.totalTriples) {
                        this.gameComplete();
                    }
                }, 600);
            }
        } else {
            this.showNotATripleFeedback(cards);
        }
    }

    showNotATripleFeedback(cards) {
        this.animateSelectedCards('shake');
        this.resetSelection();
        this.showToast(this.formatInvalidTripleMessage(cards), 2600);
    }

    showDuplicateTripleFeedback(cards) {
        this.resetSelection();
        this.flashFoundTriple(cards);
        this.showToast('Already Found');
    }

    showToast(message, duration = 1500) {
        this.clearToast();

        this.elements.toast.textContent = message;
        this.elements.toast.hidden = false;
        this.elements.toast.classList.add('visible');
        if (duration > 1500) this.elements.toast.classList.add('long');

        this.feedbackTimeout = window.setTimeout(() => {
            this.clearToast();
        }, duration);
    }

    clearToast() {
        window.clearTimeout(this.feedbackTimeout);
        this.feedbackTimeout = null;
        this.elements.toast.classList.remove('visible', 'long');
        this.elements.toast.hidden = true;
        this.elements.toast.textContent = '';
    }

    animateSelectedCards(className) {
        this.selectedCards.forEach(index => {
            const cardElement = this.elements.cardsGrid.querySelector(`[data-index="${index}"]`);
            if (!cardElement) return;

            cardElement.classList.remove(className);
            void cardElement.offsetWidth;
            cardElement.classList.add(className);
            window.setTimeout(() => cardElement.classList.remove(className), 450);
        });
    }

    flashFoundTriple(cards) {
        const tripleKey = this.getTripleKey(cards);
        const foundTripleIndex = this.foundTriples.findIndex(foundTriple => this.getTripleKey(foundTriple) === tripleKey);
        if (foundTripleIndex === -1) return;

        const startCell = foundTripleIndex * 3;
        for (let offset = 0; offset < 3; offset++) {
            const cell = this.elements.triplesTable.children[startCell + offset];
            if (!cell) continue;

            cell.classList.remove('duplicate-flash');
            void cell.offsetWidth;
            cell.classList.add('duplicate-flash');
            window.setTimeout(() => cell.classList.remove('duplicate-flash'), 600);
        }
    }
    
    getMissingTriples() {
        return this.allTriples
            .map(indices => indices.map(i => this.currentCards[i]))
            .filter(cards => !this.isTripleAlreadyFound(cards));
    }
    
    giveUp() {
        if (this.hasGivenUp) return;

        this.hasGivenUp = true;
        clearInterval(this.timerInterval);
        this.timerInterval = null;

        this.clearToast();
        this.resetSelection();
        
        this.syncControls(true);

        this.renderTriplesTable();
        this.updateTriplesHeader();
    }
    
    startTimer() {
        this.startTime = Date.now();
        this.elements.timerDisplay.textContent = '00:00';
        this.timerInterval = setInterval(() => {
            this.elements.timerDisplay.textContent = this.formatElapsedTime(Date.now() - this.startTime);
        }, 1000);
    }
    
    gameComplete() {
        clearInterval(this.timerInterval);
        this.timerInterval = null;
        this.elements.finalTime.textContent = this.formatElapsedTime(Date.now() - this.startTime);
        this.elements.completionText.textContent = `You found all ${this.totalTriples} triples in `;

        this.syncControls(true);
        this.elements.gameComplete.showModal();
    }
    
    async generateValidPuzzle() {
        const myGeneration = ++this.generationId;
        const maxAttempts = 1000;
        const chunkSize = 50;

        for (let start = 0; start < maxAttempts; start += chunkSize) {
            const end = Math.min(start + chunkSize, maxAttempts);
            for (let attempt = start; attempt < end; attempt++) {
                const cards = this.selectRandomCards();
                const allTriples = this.findAllTriplesForCards(cards);

                if (allTriples.length === 6) {
                    if (this.generationId !== myGeneration) return;
                    this.applyPuzzle(cards, allTriples);
                    return;
                }
            }
            if (this.generationId !== myGeneration) return;
            await new Promise(resolve => window.setTimeout(resolve, 0));
        }

        if (this.generationId !== myGeneration) return;
        await this.generateAcceptablePuzzle(myGeneration);
    }

    applyPuzzle(cards, allTriples) {
        this.currentCards = cards;
        this.allTriples = allTriples;
        this.totalTriples = allTriples.length;
        this.resetGameState();
        
        this.clearToast();
        this.elements.gameComplete.close();
        clearInterval(this.timerInterval);
        this.timerInterval = null;
        this.syncControls(false);
        this.renderCards();
        this.renderTriplesTable();
        this.updateTriplesHeader();
        this.startTimer();
    }
    
    async generateAcceptablePuzzle(myGeneration) {
        let bestPuzzle = null;
        let bestTriples = [];

        for (let i = 0; i < 100; i++) {
            const testCards = this.selectRandomCards();
            const testTriples = this.findAllTriplesForCards(testCards);

            if (testTriples.length > 0 && (!bestPuzzle || Math.abs(testTriples.length - 6) < Math.abs(bestTriples.length - 6))) {
                bestPuzzle = testCards;
                bestTriples = testTriples;
            }
        }

        if (this.generationId !== myGeneration) return;

        if (bestPuzzle) {
            this.applyPuzzle(bestPuzzle, bestTriples);
        } else {
            let fallbackCards, fallbackTriples;
            do {
                fallbackCards = this.selectRandomCards();
                fallbackTriples = this.findAllTriplesForCards(fallbackCards);
            } while (fallbackTriples.length === 0);
            this.applyPuzzle(fallbackCards, fallbackTriples);
        }
    }
    
    findAllTriplesForCards(cards) {
        const triples = [];

        for (let i = 0; i < cards.length; i++) {
            for (let j = i + 1; j < cards.length; j++) {
                for (let k = j + 1; k < cards.length; k++) {
                    if (this.isValidTriple(cards[i], cards[j], cards[k])) {
                        triples.push([i, j, k]);
                    }
                }
            }
        }

        return triples;
    }

    resetSelection() {
        this.selectedCards.forEach(index => {
            const cardElement = this.elements.cardsGrid.querySelector(`[data-index="${index}"]`);
            if (cardElement) {
                cardElement.classList.remove('selected');
            }
        });

        this.selectedCards = [];
    }

    resetGameState() {
        this.selectedCards = [];
        this.foundTriples = [];
        this.foundTripleKeys = new Set();
        this.hasGivenUp = false;
    }

    syncControls(isGameOver) {
        this.elements.giveUpButton.disabled = isGameOver;
        this.elements.giveUpButton.textContent = isGameOver ? 'Game Over' : 'Give Up';
        this.elements.newGameButton.style.display = isGameOver ? 'block' : 'none';
    }

    ensureStripePattern(patternId, fill) {
        let sprite = document.getElementById('svg-pattern-defs');
        if (!sprite) {
            sprite = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
            sprite.setAttribute('id', 'svg-pattern-defs');
            sprite.setAttribute('aria-hidden', 'true');
            sprite.style.position = 'absolute';
            sprite.style.width = '0';
            sprite.style.height = '0';
            sprite.style.overflow = 'hidden';
            document.body.prepend(sprite);

            const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
            sprite.appendChild(defs);
        }

        if (document.getElementById(patternId)) {
            return;
        }

        const defs = sprite.querySelector('defs');
        const pattern = document.createElementNS('http://www.w3.org/2000/svg', 'pattern');
        pattern.setAttribute('id', patternId);
        pattern.setAttribute('patternUnits', 'userSpaceOnUse');
        pattern.setAttribute('width', '4');
        pattern.setAttribute('height', '4');

        const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
        rect.setAttribute('width', '2');
        rect.setAttribute('height', '4');
        rect.setAttribute('fill', fill);

        pattern.appendChild(rect);
        defs.appendChild(pattern);
    }

    formatElapsedTime(elapsedMs) {
        const totalSeconds = Math.floor(elapsedMs / 1000);
        const hours = Math.floor(totalSeconds / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);
        const seconds = totalSeconds % 60;
        const mm = minutes.toString().padStart(2, '0');
        const ss = seconds.toString().padStart(2, '0');
        return hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`;
    }
}

function initThemeToggle() {
    const toggle = document.getElementById('theme-toggle');
    let saved;
    try { saved = localStorage.getItem('theme'); } catch { /* private browsing / cookies disabled */ }
    if (saved) {
        document.documentElement.setAttribute('data-theme', saved);
    } else if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
        document.documentElement.setAttribute('data-theme', 'dark');
    }
    function updateIcon() {
        const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
        toggle.textContent = isDark ? '\u2600\uFE0F' : '\uD83C\uDF19';
    }
    updateIcon();
    toggle.addEventListener('click', () => {
        const current = document.documentElement.getAttribute('data-theme');
        const next = current === 'dark' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', next);
        try { localStorage.setItem('theme', next); } catch { /* ignore */ }
        updateIcon();
    });
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
        let hasUserPref;
        try { hasUserPref = localStorage.getItem('theme'); } catch { /* ignore */ }
        if (!hasUserPref) {
            document.documentElement.setAttribute('data-theme', e.matches ? 'dark' : 'light');
            updateIcon();
        }
    });
}

window.addEventListener('DOMContentLoaded', () => {
    game = new TriplesGame();
    initThemeToggle();
});

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { TriplesGame };
}
