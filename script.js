/**
 * Modern Calculator Application Logic - Quantum Calc
 */

class CalculatorEngine {
    constructor() {
        this.expression = '';
        this.result = '0';
        this.shouldResetScreen = false;
    }

    // Set standard expression
    setExpression(expr) {
        this.expression = expr;
    }

    // Clear everything
    clear() {
        this.expression = '';
        this.result = '0';
        this.shouldResetScreen = false;
    }

    // Delete last character
    deleteLast() {
        if (this.shouldResetScreen) {
            this.clear();
            return;
        }

        if (this.expression.length > 0) {
            // Check if we are deleting a function like "sin(", "cos(", etc.
            const functions = ['sin(', 'cos(', 'tan(', 'log(', 'sqrt('];
            let deletedFunction = false;

            for (const func of functions) {
                if (this.expression.endsWith(func)) {
                    this.expression = this.expression.slice(0, -func.length);
                    deletedFunction = true;
                    break;
                }
            }

            if (!deletedFunction) {
                // Check for "ln("
                if (this.expression.endsWith('ln(')) {
                    this.expression = this.expression.slice(0, -3);
                } else {
                    this.expression = this.expression.slice(0, -1);
                }
            }
        }
    }

    // Append values or operators to the expression
    append(token) {
        if (this.shouldResetScreen) {
            // If starting input after an evaluation
            if (this.isOperator(token) || token === '%' || token === '^' || token === '!') {
                // If it's an operator, start with previous result
                this.expression = this.result;
            } else {
                // Otherwise, start fresh
                this.expression = '';
            }
            this.shouldResetScreen = false;
        }

        this.expression += token;
    }

    // Helper: check if a token is a mathematical operator
    isOperator(token) {
        return ['+', '−', '×', '÷'].includes(token);
    }

    // Toggle positive / negative sign of the last number in the expression
    toggleSign() {
        if (this.shouldResetScreen) {
            this.expression = this.result;
            this.shouldResetScreen = false;
        }

        if (this.expression === '' || this.expression === '0') {
            this.expression = '-';
            return;
        }

        // Find the last number in the expression
        // Matching digits optionally containing dots, at the end of the string
        const lastNumRegex = /(\b\d+(?:\.\d+)?|\bπ|\be)$/;
        const match = this.expression.match(lastNumRegex);

        if (match) {
            const lastNum = match[0];
            const startIndex = this.expression.lastIndexOf(lastNum);
            
            // Check if there is a minus sign right before this number
            const beforeNum = this.expression.slice(0, startIndex);
            if (beforeNum.endsWith('-')) {
                // Remove minus sign
                this.expression = beforeNum.slice(0, -1) + lastNum;
            } else if (beforeNum.endsWith('+')) {
                // Replace plus with minus
                this.expression = beforeNum.slice(0, -1) + '-' + lastNum;
            } else if (beforeNum === '' || ['(', '×', '÷'].includes(beforeNum.slice(-1))) {
                // Just insert minus
                this.expression = beforeNum + '-' + lastNum;
            } else {
                // Put minus inside parentheses or subtract
                this.expression = beforeNum + '-' + lastNum;
            }
        } else {
            // If the expression ends with something else, or is empty, just append minus
            if (this.expression.endsWith('-')) {
                this.expression = this.expression.slice(0, -1);
            } else {
                this.expression += '-';
            }
        }
    }

    // Calculate factorial helper
    factorial(n) {
        if (n < 0) return NaN;
        if (n === 0 || n === 1) return 1;
        if (!Number.isInteger(n)) return NaN; // Int-only factorial
        if (n > 170) return Infinity; // Limit overflow
        let result = 1;
        for (let i = 2; i <= n; i++) {
            result *= i;
        }
        return result;
    }

    // Format final result float precision
    formatResult(val) {
        if (isNaN(val)) return 'Error';
        if (!isFinite(val)) return 'Infinity';
        
        // Handle floating precision errors (e.g. 0.1 + 0.2)
        const fixedVal = parseFloat(val.toFixed(10));
        
        // Convert to string and restrict display length
        let str = fixedVal.toString();
        if (str.includes('.') && str.length > 14) {
            // Try exponential notation for long floats
            if (Math.abs(fixedVal) < 1e-6 || Math.abs(fixedVal) > 1e12) {
                return fixedVal.toExponential(6);
            }
            return parseFloat(fixedVal.toFixed(8)).toString();
        }
        
        // Format large integers to exponential if they exceed standard screens
        if (Math.abs(val) > 1e15) {
            return val.toExponential(6);
        }
        
        return str;
    }

    // Safely evaluate the current mathematical expression
    calculate() {
        if (!this.expression) return { success: false, error: 'Empty expression' };

        let evaluatedExpr = this.expression;

        // Replace visual operators with JS math operators
        evaluatedExpr = evaluatedExpr
            .replace(/÷/g, '/')
            .replace(/×/g, '*')
            .replace(/−/g, '-')
            .replace(/π/g, 'Math.PI')
            .replace(/e/g, 'Math.E')
            .replace(/\^/g, '**')
            .replace(/%/g, '*0.01');

        // Replace scientific functions
        evaluatedExpr = evaluatedExpr
            .replace(/sin\(/g, 'Math.sin(')
            .replace(/cos\(/g, 'Math.cos(')
            .replace(/tan\(/g, 'Math.tan(')
            .replace(/log\(/g, 'Math.log10(')
            .replace(/ln\(/g, 'Math.log(')
            .replace(/√\(/g, 'Math.sqrt(');

        // Pre-evaluate factorial expressions (e.g., 5! -> factorial(5))
        // Match numbers or parenthesized statements before '!'
        let factorialRegex = /(\b\d+(?:\.\d+)?|\((?:[^()]+|\([^()]*\))*\))!/g;
        let loops = 0;
        while (factorialRegex.test(evaluatedExpr) && loops < 100) {
            loops++;
            evaluatedExpr = evaluatedExpr.replace(factorialRegex, (match, group) => {
                if (group.startsWith('(')) {
                    // Try to evaluate expression inside parentheses first
                    try {
                        // Strip out outer parentheses and eval
                        const cleanParen = group.slice(1, -1);
                        // We need a sub-evaluation here
                        const subVal = this.evaluateSubExpression(cleanParen);
                        return `this.factorial(${subVal})`;
                    } catch {
                        return `NaN`;
                    }
                }
                return `this.factorial(${group})`;
            });
        }

        try {
            // Strict syntax verification to block random JS injections
            const verifiedExpr = evaluatedExpr
                .replace(/Math\.(sin|cos|tan|log|log10|sqrt|PI|E)/g, '')
                .replace(/this\.factorial/g, '')
                .replace(/\*\*/g, '')
                .replace(/[0-9+\-*/().\s,]/g, '');

            if (verifiedExpr.length > 0) {
                throw new Error("Invalid Input");
            }

            // Create evaluation context
            const evalFn = new Function(`return (${evaluatedExpr});`);
            const finalValue = evalFn.call(this);

            if (typeof finalValue !== 'number' || isNaN(finalValue)) {
                throw new Error("Mathematical Error");
            }

            const rawExpr = this.expression;
            this.result = this.formatResult(finalValue);
            this.shouldResetScreen = true;
            
            return {
                success: true,
                expression: rawExpr,
                result: this.result
            };

        } catch (error) {
            this.result = 'Error';
            this.shouldResetScreen = true;
            return { success: false, error: error.message };
        }
    }

    // Helper for bracket evaluation in factorials
    evaluateSubExpression(expr) {
        let clean = expr
            .replace(/÷/g, '/')
            .replace(/×/g, '*')
            .replace(/−/g, '-')
            .replace(/π/g, 'Math.PI')
            .replace(/e/g, 'Math.E')
            .replace(/\^/g, '**')
            .replace(/%/g, '*0.01')
            .replace(/sin\(/g, 'Math.sin(')
            .replace(/cos\(/g, 'Math.cos(')
            .replace(/tan\(/g, 'Math.tan(')
            .replace(/log\(/g, 'Math.log10(')
            .replace(/ln\(/g, 'Math.log(')
            .replace(/√\(/g, 'Math.sqrt(');
        
        const evalFn = new Function(`return (${clean});`);
        return evalFn.call(this);
    }
}

/* ==========================================================================
   UI Logic & DOM Integrations
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
    // Instantiate Core Engine
    const calc = new CalculatorEngine();

    // DOM References
    const body = document.body;
    const calcContainer = document.querySelector('.calculator-app');
    const displayExpression = document.getElementById('display-expression');
    const displayResult = document.getElementById('display-result');
    const themeToggleBtn = document.getElementById('theme-toggle');
    const historyToggleBtn = document.getElementById('history-toggle');
    const historyPanel = document.getElementById('history-panel');
    const historyList = document.getElementById('history-list');
    const clearHistoryBtn = document.getElementById('clear-history');
    const modeToggleBtn = document.getElementById('mode-toggle');
    const scientificPanel = document.getElementById('scientific-panel');
    const keysGrid = document.querySelectorAll('.key');

    // Load User Preferences from localStorage
    let currentTheme = localStorage.getItem('calc-theme') || 'dark';
    let isSciActive = localStorage.getItem('calc-scientific') === 'true';
    let calculationHistory = JSON.parse(localStorage.getItem('calc-history')) || [];

    // Initialize UI settings
    initSettings();

    function initSettings() {
        // Theme
        body.className = currentTheme + '-theme';
        
        // Scientific Mode
        if (isSciActive) {
            calcContainer.classList.add('scientific-active');
            scientificPanel.classList.remove('collapsed');
            modeToggleBtn.classList.add('active');
        } else {
            calcContainer.classList.remove('scientific-active');
            scientificPanel.classList.add('collapsed');
            modeToggleBtn.classList.remove('active');
        }

        // Render History Items
        renderHistory();
    }

    /* ==========================================================================
       Display Updaters
       ========================================================================== */
    function updateDisplay() {
        displayExpression.textContent = calc.expression || '';
        displayResult.textContent = calc.result || '0';
        
        // Scroll displays to show newest input
        displayExpression.scrollLeft = displayExpression.scrollWidth;
        displayResult.scrollLeft = displayResult.scrollWidth;
    }

    function triggerResultBlink() {
        displayResult.classList.remove('blink');
        void displayResult.offsetWidth; // Trigger reflow
        displayResult.classList.add('blink');
    }

    /* ==========================================================================
       History Logic
       ========================================================================== */
    function saveHistory(expr, res) {
        // Unshift to place newest calculations first
        calculationHistory.unshift({ expression: expr, result: res });
        // Cap history to 50 items
        if (calculationHistory.length > 50) {
            calculationHistory.pop();
        }
        localStorage.setItem('calc-history', JSON.stringify(calculationHistory));
        renderHistory();
    }

    function renderHistory() {
        historyList.innerHTML = '';
        
        if (calculationHistory.length === 0) {
            historyList.innerHTML = '<div class="empty-history-msg">No calculations yet</div>';
            return;
        }

        calculationHistory.forEach((item, index) => {
            const historyItem = document.createElement('div');
            historyItem.classList.add('history-item');
            historyItem.setAttribute('data-index', index);
            historyItem.innerHTML = `
                <span class="history-item-expression">${item.expression}</span>
                <span class="history-item-result">= ${item.result}</span>
            `;
            
            // Clicking an item loads it back into the display
            historyItem.addEventListener('click', () => {
                calc.setExpression(item.expression);
                calc.result = item.result;
                calc.shouldResetScreen = true;
                updateDisplay();
                triggerResultBlink();
                toggleHistoryDrawer(false);
            });

            historyList.appendChild(historyItem);
        });
    }

    function toggleHistoryDrawer(forceState = null) {
        const isVisible = forceState !== null ? forceState : !historyPanel.classList.contains('visible');
        if (isVisible) {
            historyPanel.classList.add('visible');
            historyPanel.classList.remove('hidden');
        } else {
            historyPanel.classList.remove('visible');
            // Wait for transition before hiding display element completely
            setTimeout(() => {
                if (!historyPanel.classList.contains('visible')) {
                    historyPanel.classList.add('hidden');
                }
            }, 400);
        }
    }

    /* ==========================================================================
       Event Listeners - Buttons
       ========================================================================== */
    keysGrid.forEach(key => {
        key.addEventListener('click', () => {
            const val = key.getAttribute('data-value');
            const action = key.getAttribute('data-action');

            if (val) {
                // Number or decimal point input
                calc.append(val);
                updateDisplay();
            } else if (action) {
                // Button Actions
                handleAction(action);
            }
        });
    });

    function handleAction(action) {
        switch (action) {
            case 'clear':
                calc.clear();
                updateDisplay();
                break;
            case 'backspace':
                calc.deleteLast();
                updateDisplay();
                break;
            case 'add':
                calc.append('+');
                updateDisplay();
                break;
            case 'subtract':
                calc.append('−');
                updateDisplay();
                break;
            case 'multiply':
                calc.append('×');
                updateDisplay();
                break;
            case 'divide':
                calc.append('÷');
                updateDisplay();
                break;
            case 'percentage':
                calc.append('%');
                updateDisplay();
                break;
            case 'toggle-sign':
                calc.toggleSign();
                updateDisplay();
                break;
            case 'power':
                calc.append('^');
                updateDisplay();
                break;
            case 'sin':
                calc.append('sin(');
                updateDisplay();
                break;
            case 'cos':
                calc.append('cos(');
                updateDisplay();
                break;
            case 'tan':
                calc.append('tan(');
                updateDisplay();
                break;
            case 'log':
                calc.append('log(');
                updateDisplay();
                break;
            case 'ln':
                calc.append('ln(');
                updateDisplay();
                break;
            case 'sqrt':
                calc.append('√(');
                updateDisplay();
                break;
            case 'pi':
                calc.append('π');
                updateDisplay();
                break;
            case 'e':
                calc.append('e');
                updateDisplay();
                break;
            case 'paren-open':
                calc.append('(');
                updateDisplay();
                break;
            case 'paren-close':
                calc.append(')');
                updateDisplay();
                break;
            case 'factorial':
                calc.append('!');
                updateDisplay();
                break;
            case 'calculate':
                const calculation = calc.calculate();
                updateDisplay();
                if (calculation.success) {
                    triggerResultBlink();
                    saveHistory(calculation.expression, calculation.result);
                }
                break;
        }
    }

    // Toggle Scientific / Advanced panel
    modeToggleBtn.addEventListener('click', () => {
        isSciActive = !isSciActive;
        localStorage.setItem('calc-scientific', isSciActive);
        
        if (isSciActive) {
            calcContainer.classList.add('scientific-active');
            scientificPanel.classList.remove('collapsed');
            modeToggleBtn.classList.add('active');
        } else {
            calcContainer.classList.remove('scientific-active');
            scientificPanel.classList.add('collapsed');
            modeToggleBtn.classList.remove('active');
        }
    });

    // Theme Switch
    themeToggleBtn.addEventListener('click', () => {
        currentTheme = currentTheme === 'dark' ? 'light' : 'dark';
        body.className = currentTheme + '-theme';
        localStorage.setItem('calc-theme', currentTheme);
    });

    // History Toggle Drawer
    historyToggleBtn.addEventListener('click', () => toggleHistoryDrawer());
    
    // Clear History Button
    clearHistoryBtn.addEventListener('click', () => {
        calculationHistory = [];
        localStorage.removeItem('calc-history');
        renderHistory();
    });

    // Click outside history drawer to close it
    document.addEventListener('click', (e) => {
        if (!historyPanel.contains(e.target) && 
            !historyToggleBtn.contains(e.target) && 
            historyPanel.classList.contains('visible')) {
            toggleHistoryDrawer(false);
        }
    });

    /* ==========================================================================
       Keyboard Support
       ========================================================================== */
    document.addEventListener('keydown', (e) => {
        // Prevent keyboard shortcuts triggering browser behaviors if they conflict
        if (e.key === 'Backspace' || e.key === 'Escape' || e.key === '/') {
            e.preventDefault();
        }

        // Map keys to values/actions
        const key = e.key;

        if (key >= '0' && key <= '9') {
            calc.append(key);
            updateDisplay();
        } else if (key === '.') {
            calc.append('.');
            updateDisplay();
        } else if (key === '+') {
            calc.append('+');
            updateDisplay();
        } else if (key === '-') {
            calc.append('−');
            updateDisplay();
        } else if (key === '*') {
            calc.append('×');
            updateDisplay();
        } else if (key === '/') {
            calc.append('÷');
            updateDisplay();
        } else if (key === '%') {
            calc.append('%');
            updateDisplay();
        } else if (key === '^') {
            calc.append('^');
            updateDisplay();
        } else if (key === '!') {
            calc.append('!');
            updateDisplay();
        } else if (key === '(') {
            calc.append('(');
            updateDisplay();
        } else if (key === ')') {
            calc.append(')');
            updateDisplay();
        } else if (key === 'Enter' || key === '=') {
            const calculation = calc.calculate();
            updateDisplay();
            if (calculation.success) {
                triggerResultBlink();
                saveHistory(calculation.expression, calculation.result);
            }
        } else if (key === 'Backspace') {
            calc.deleteLast();
            updateDisplay();
        } else if (key === 'Escape' || key.toLowerCase() === 'c') {
            calc.clear();
            updateDisplay();
        } else if (key === 'h' || key === 'H') {
            toggleHistoryDrawer();
        } else if (key === 's' || key === 'S') {
            modeToggleBtn.click();
        }
    });
});
