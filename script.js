/**
 * アイテム減少タイマー
 * 指定した時間間隔でアイテム所持数を減少させる
 */

class ItemDecreaseTimer {
    constructor() {
        // DOM Elements
        this.elements = {
            currentCount: document.getElementById('currentCount'),
            progressBar: document.getElementById('progressBar'),
            initialDisplay: document.getElementById('initialDisplay'),
            initialCountInput: document.getElementById('initialCount'),
            decreaseAmountInput: document.getElementById('decreaseAmount'),
            intervalTimeInput: document.getElementById('intervalTime'),
            itemEmoji: document.getElementById('itemEmoji'),
            itemImage: document.getElementById('itemImage'),
            itemIcon: document.querySelector('.item-icon'),
            timerStatus: document.getElementById('timerStatus'),
            elapsedTime: document.getElementById('elapsedTime'),
            totalTime: document.getElementById('totalTime'),
            remainingTime: document.getElementById('remainingTime'),
            remainingTimeContainer: document.querySelector('.remaining-time'),
            startBtn: document.getElementById('startBtn'),
            pauseBtn: document.getElementById('pauseBtn'),
            resetBtn: document.getElementById('resetBtn'),
            logContainer: document.getElementById('logContainer'),
            clearLogBtn: document.getElementById('clearLogBtn'),
            emojiButtons: document.querySelectorAll('.emoji-btn'),
            iconImageInput: document.getElementById('iconImageInput'),
            selectedFileName: document.getElementById('selectedFileName'),
            clearImageBtn: document.getElementById('clearImageBtn'),
            imageUploadBtn: document.querySelector('.image-upload-btn')
        };

        // State
        this.state = {
            initialCount: 100,
            currentCount: 100,
            decreaseAmount: 1,
            intervalTime: 1, // seconds
            isRunning: false,
            isPaused: false,
            startTime: null,
            pausedTime: 0,
            totalPausedDuration: 0
        };

        // Timers
        this.decreaseInterval = null;
        this.elapsedInterval = null;

        // Initialize
        this.init();
    }

    init() {
        this.bindEvents();
        this.updateDisplay();
        this.updateTimeEstimates();
        this.addLog('準備完了', 'info');
    }

    bindEvents() {
        // Control buttons
        this.elements.startBtn.addEventListener('click', () => this.start());
        this.elements.pauseBtn.addEventListener('click', () => this.togglePause());
        this.elements.resetBtn.addEventListener('click', () => this.reset());

        // Settings inputs
        this.elements.initialCountInput.addEventListener('change', (e) => {
            const value = Math.max(1, parseInt(e.target.value) || 1);
            e.target.value = value;
            if (!this.state.isRunning) {
                this.state.initialCount = value;
                this.state.currentCount = value;
                this.updateDisplay();
                this.updateTimeEstimates();
            }
        });

        this.elements.decreaseAmountInput.addEventListener('change', (e) => {
            const value = Math.max(1, parseInt(e.target.value) || 1);
            e.target.value = value;
            this.state.decreaseAmount = value;
            this.updateTimeEstimates();
        });

        this.elements.intervalTimeInput.addEventListener('change', (e) => {
            const value = Math.max(0.1, parseFloat(e.target.value) || 1);
            e.target.value = value;
            this.state.intervalTime = value;
            this.updateTimeEstimates();
        });

        // Emoji selector
        this.elements.emojiButtons.forEach(btn => {
            btn.addEventListener('click', () => {
                this.elements.emojiButtons.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.elements.itemEmoji.textContent = btn.dataset.emoji;

                // Hide image and show emoji
                this.clearCustomImage();
            });
        });

        // Image upload handler
        this.elements.iconImageInput.addEventListener('change', (e) => {
            this.handleImageUpload(e);
        });

        // Clear image button
        this.elements.clearImageBtn.addEventListener('click', () => {
            this.clearCustomImage();
        });

        // Clear log button
        this.elements.clearLogBtn.addEventListener('click', () => this.clearLog());
    }

    handleImageUpload(e) {
        const file = e.target.files[0];
        if (!file) return;

        // Check if file is an image
        if (!file.type.startsWith('image/')) {
            this.addLog('画像ファイルを選択してください', 'warning');
            return;
        }

        // Check file size (max 5MB)
        if (file.size > 5 * 1024 * 1024) {
            this.addLog('ファイルサイズは5MB以下にしてください', 'warning');
            return;
        }

        const reader = new FileReader();
        reader.onload = (event) => {
            // Set image source
            this.elements.itemImage.src = event.target.result;
            this.elements.itemImage.style.display = 'block';
            this.elements.itemEmoji.style.display = 'none';
            this.elements.itemIcon.classList.add('has-image');

            // Update UI
            this.elements.selectedFileName.textContent = file.name;
            this.elements.clearImageBtn.style.display = 'flex';
            this.elements.imageUploadBtn.classList.add('has-image');

            // Deselect emoji buttons
            this.elements.emojiButtons.forEach(b => b.classList.remove('active'));

            this.addLog(`アイコンを画像に変更: ${file.name}`, 'info');
        };

        reader.onerror = () => {
            this.addLog('画像の読み込みに失敗しました', 'warning');
        };

        reader.readAsDataURL(file);
    }

    clearCustomImage() {
        this.elements.itemImage.src = '';
        this.elements.itemImage.style.display = 'none';
        this.elements.itemEmoji.style.display = 'block';
        this.elements.itemIcon.classList.remove('has-image');

        this.elements.selectedFileName.textContent = '';
        this.elements.clearImageBtn.style.display = 'none';
        this.elements.imageUploadBtn.classList.remove('has-image');
        this.elements.iconImageInput.value = '';
    }

    start() {
        if (this.state.isRunning && !this.state.isPaused) return;

        // If starting fresh (not resuming from pause)
        if (!this.state.isRunning) {
            // Apply current settings
            this.state.initialCount = Math.max(1, parseInt(this.elements.initialCountInput.value) || 1);
            this.state.currentCount = this.state.initialCount;
            this.state.decreaseAmount = Math.max(1, parseInt(this.elements.decreaseAmountInput.value) || 1);
            this.state.intervalTime = Math.max(0.1, parseFloat(this.elements.intervalTimeInput.value) || 1);
            this.state.startTime = Date.now();
            this.state.totalPausedDuration = 0;

            this.updateDisplay();
            this.addLog(`タイマー開始: ${this.state.initialCount}個, ${this.state.intervalTime}秒ごとに${this.state.decreaseAmount}個減少`, 'success');
        } else {
            // Resuming from pause
            this.state.totalPausedDuration += Date.now() - this.state.pausedTime;
            this.addLog('タイマー再開', 'success');
        }

        this.state.isRunning = true;
        this.state.isPaused = false;

        // Disable settings while running
        this.toggleSettings(false);

        // Update UI
        this.elements.startBtn.disabled = true;
        this.elements.pauseBtn.disabled = false;
        this.elements.timerStatus.className = 'timer-status running';
        this.elements.timerStatus.querySelector('.status-text').textContent = '実行中';

        // Start the decrease interval
        this.decreaseInterval = setInterval(() => {
            this.decreaseItem();
        }, this.state.intervalTime * 1000);

        // Start elapsed time counter
        this.elapsedInterval = setInterval(() => {
            this.updateElapsedTime();
        }, 100);
    }

    togglePause() {
        if (!this.state.isRunning) return;

        if (this.state.isPaused) {
            // Resume
            this.start();
        } else {
            // Pause
            this.state.isPaused = true;
            this.state.pausedTime = Date.now();

            clearInterval(this.decreaseInterval);
            clearInterval(this.elapsedInterval);

            this.elements.startBtn.disabled = false;
            this.elements.pauseBtn.querySelector('.btn-text').textContent = '再開';
            this.elements.timerStatus.className = 'timer-status paused';
            this.elements.timerStatus.querySelector('.status-text').textContent = '一時停止';

            this.addLog('タイマー一時停止', 'warning');
        }
    }

    reset() {
        // Stop all intervals
        clearInterval(this.decreaseInterval);
        clearInterval(this.elapsedInterval);

        // Reset state
        this.state.isRunning = false;
        this.state.isPaused = false;
        this.state.startTime = null;
        this.state.totalPausedDuration = 0;

        // Reset count to initial value from input
        this.state.initialCount = Math.max(1, parseInt(this.elements.initialCountInput.value) || 1);
        this.state.currentCount = this.state.initialCount;

        // Re-enable settings
        this.toggleSettings(true);

        // Update UI
        this.elements.startBtn.disabled = false;
        this.elements.pauseBtn.disabled = true;
        this.elements.pauseBtn.querySelector('.btn-text').textContent = '一時停止';
        this.elements.timerStatus.className = 'timer-status';
        this.elements.timerStatus.querySelector('.status-text').textContent = '停止中';
        this.elements.elapsedTime.textContent = '00:00:00';
        this.elements.currentCount.classList.remove('zero-state');

        this.updateDisplay();
        this.addLog('リセットしました', 'info');
    }

    decreaseItem() {
        if (this.state.currentCount <= 0) {
            this.stop();
            return;
        }

        const previousCount = this.state.currentCount;
        this.state.currentCount = Math.max(0, this.state.currentCount - this.state.decreaseAmount);

        // Add animation
        this.elements.currentCount.classList.add('decrease-animation');
        setTimeout(() => {
            this.elements.currentCount.classList.remove('decrease-animation');
        }, 300);

        this.updateDisplay();

        const decreased = previousCount - this.state.currentCount;
        this.addLog(`-${decreased}個 (残り: ${this.state.currentCount}個)`, 'decrease');

        if (this.state.currentCount <= 0) {
            this.stop();
        }
    }

    stop() {
        clearInterval(this.decreaseInterval);
        clearInterval(this.elapsedInterval);

        this.state.isRunning = false;
        this.state.isPaused = false;

        this.elements.startBtn.disabled = false;
        this.elements.pauseBtn.disabled = true;
        this.elements.timerStatus.className = 'timer-status';
        this.elements.timerStatus.querySelector('.status-text').textContent = '完了';
        this.elements.currentCount.classList.add('zero-state');

        this.toggleSettings(true);

        this.addLog('アイテムがなくなりました！', 'warning');

        // Show notification
        this.showNotification();
    }

    updateDisplay() {
        this.elements.currentCount.textContent = this.state.currentCount.toLocaleString();
        this.elements.initialDisplay.textContent = `初期値: ${this.state.initialCount.toLocaleString()}`;

        // Update progress bar
        const percentage = (this.state.currentCount / this.state.initialCount) * 100;
        this.elements.progressBar.style.width = `${percentage}%`;

        // Change progress bar color based on remaining percentage
        if (percentage <= 10) {
            this.elements.progressBar.style.background = 'var(--gradient-danger)';
        } else if (percentage <= 30) {
            this.elements.progressBar.style.background = 'var(--gradient-warning)';
        } else {
            this.elements.progressBar.style.background = 'var(--gradient-primary)';
        }
    }

    updateElapsedTime() {
        if (!this.state.startTime) return;

        const elapsed = Date.now() - this.state.startTime - this.state.totalPausedDuration;
        const hours = Math.floor(elapsed / 3600000);
        const minutes = Math.floor((elapsed % 3600000) / 60000);
        const seconds = Math.floor((elapsed % 60000) / 1000);

        this.elements.elapsedTime.textContent =
            `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

        // Update remaining time during runtime
        this.updateRemainingTime();
    }

    /**
     * 予測完了時間と残り時間を計算・表示
     */
    updateTimeEstimates() {
        const initialCount = parseInt(this.elements.initialCountInput.value) || 100;
        const decreaseAmount = parseInt(this.elements.decreaseAmountInput.value) || 1;
        const intervalTime = parseFloat(this.elements.intervalTimeInput.value) || 1;

        // 合計回数を計算（切り上げ）
        const totalIterations = Math.ceil(initialCount / decreaseAmount);
        // 合計秒数
        const totalSeconds = totalIterations * intervalTime;

        // 時間・分・秒に変換
        const totalTimeStr = this.formatTime(totalSeconds);
        this.elements.totalTime.textContent = totalTimeStr;
        this.elements.remainingTime.textContent = totalTimeStr;

        // 残り時間のスタイルをリセット
        this.elements.remainingTimeContainer.classList.remove('warning', 'danger');
    }

    /**
     * 残り時間を更新（タイマー実行中）
     */
    updateRemainingTime() {
        const currentCount = this.state.currentCount;
        const decreaseAmount = this.state.decreaseAmount;
        const intervalTime = this.state.intervalTime;

        // 残り回数を計算
        const remainingIterations = Math.ceil(currentCount / decreaseAmount);
        // 残り秒数
        const remainingSeconds = remainingIterations * intervalTime;

        // 時間・分・秒に変換
        const remainingTimeStr = this.formatTime(remainingSeconds);
        this.elements.remainingTime.textContent = remainingTimeStr;

        // 残りパーセンテージに応じてスタイル変更
        const percentage = (currentCount / this.state.initialCount) * 100;
        this.elements.remainingTimeContainer.classList.remove('warning', 'danger');

        if (percentage <= 10) {
            this.elements.remainingTimeContainer.classList.add('danger');
        } else if (percentage <= 30) {
            this.elements.remainingTimeContainer.classList.add('warning');
        }
    }

    /**
     * 秒数を時:分:秒 形式にフォーマット
     */
    formatTime(totalSeconds) {
        const hours = Math.floor(totalSeconds / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);
        const seconds = Math.floor(totalSeconds % 60);

        return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    }

    toggleSettings(enabled) {
        this.elements.initialCountInput.disabled = !enabled;
        // Allow changing these during runtime
        // this.elements.decreaseAmountInput.disabled = !enabled;
        // this.elements.intervalTimeInput.disabled = !enabled;
    }

    addLog(message, type = 'info') {
        const now = new Date();
        const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;

        const logEntry = document.createElement('div');
        logEntry.className = `log-entry log-${type}`;
        logEntry.innerHTML = `
            <span class="log-time">${timeStr}</span>
            <span class="log-message">${message}</span>
        `;

        this.elements.logContainer.insertBefore(logEntry, this.elements.logContainer.firstChild);

        // Limit log entries
        while (this.elements.logContainer.children.length > 100) {
            this.elements.logContainer.removeChild(this.elements.logContainer.lastChild);
        }
    }

    clearLog() {
        this.elements.logContainer.innerHTML = '';
        this.addLog('ログをクリアしました', 'info');
    }

    showNotification() {
        // Try to show browser notification
        if ('Notification' in window) {
            if (Notification.permission === 'granted') {
                new Notification('アイテム減少タイマー', {
                    body: 'アイテムがなくなりました！',
                    icon: '📦'
                });
            } else if (Notification.permission !== 'denied') {
                Notification.requestPermission().then(permission => {
                    if (permission === 'granted') {
                        new Notification('アイテム減少タイマー', {
                            body: 'アイテムがなくなりました！',
                            icon: '📦'
                        });
                    }
                });
            }
        }

        // Also show alert as fallback
        setTimeout(() => {
            alert('🎉 アイテムがなくなりました！');
        }, 100);
    }
}

// Initialize app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.itemTimer = new ItemDecreaseTimer();
});
