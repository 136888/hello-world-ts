// 数据存储
let wordLists = {};
let currentListId = null;
let currentWordIndex = 0;
let learnedWords = new Set();
let isReading = false;
let readingTimeout = null;
let currentWordOrder = [];

// 分页相关
let currentPage = 1;
let itemsPerPage = 10;
let allWordsForDisplay = [];

// 设置
let settings = {
    showChinese: true,
    showEnglish: true,
    repeatCount: 1,
    repeatInterval: 1,
    autoNext: false,
    voice: 'default',
    speed: 1.0,
    randomWord: false
};

// 初始化
function init() {
    loadData();
    renderListButtons();
    updateDisplay();
    loadVoices();
}

// 加载数据
function loadData() {
    const saved = localStorage.getItem('wordLists');
    if (saved) {
        wordLists = JSON.parse(saved);
    }
    const savedSettings = localStorage.getItem('wordSettings');
    if (savedSettings) {
        settings = { ...settings, ...JSON.parse(savedSettings) };
    }
    const savedProgress = localStorage.getItem('wordProgress');
    if (savedProgress) {
        const progress = JSON.parse(savedProgress);
        currentListId = progress.currentListId;
        currentWordIndex = progress.currentWordIndex || 0;
        learnedWords = new Set(progress.learnedWords || []);
    }
    applySettings();
}

// 保存数据
function saveData() {
    localStorage.setItem('wordLists', JSON.stringify(wordLists));
    localStorage.setItem('wordSettings', JSON.stringify(settings));
    localStorage.setItem('wordProgress', JSON.stringify({
        currentListId,
        currentWordIndex,
        learnedWords: Array.from(learnedWords)
    }));
}

// 应用设置
function applySettings() {
    document.getElementById('showChinese').checked = settings.showChinese;
    document.getElementById('showEnglish').checked = settings.showEnglish;
    document.getElementById('repeatCount').value = settings.repeatCount;
    document.getElementById('repeatInterval').value = settings.repeatInterval;
    document.getElementById('autoNext').checked = settings.autoNext;
    document.getElementById('randomWord').checked = settings.randomWord;
}

// 渲染列表按钮
function renderListButtons() {
    const container = document.getElementById('listButtons');
    container.innerHTML = '';
    Object.keys(wordLists).forEach(listId => {
        const btn = document.createElement('button');
        btn.className = 'list-btn' + (listId === currentListId ? ' active' : '');
        btn.textContent = wordLists[listId].name;
        btn.onclick = () => switchList(listId);
        container.appendChild(btn);
    });
}

// 切换列表
function switchList(listId) {
    currentListId = listId;
    currentWordIndex = 0;
    learnedWords.clear();
    currentWordOrder = [];
    renderListButtons();
    loadCurrentWord();
    updateProgress();
    saveData();
}

// 加载当前单词
function loadCurrentWord() {
    if (!currentListId || !wordLists[currentListId]) {
        document.getElementById('wordEnglish').textContent = '请选择单词列表';
        document.getElementById('wordChinese').textContent = '';
        return;
    }

    const list = wordLists[currentListId];
    if (list.words.length === 0) {
        document.getElementById('wordEnglish').textContent = '列表为空';
        document.getElementById('wordChinese').textContent = '';
        return;
    }

    // 生成单词顺序
    if (currentWordOrder.length === 0) {
        if (settings.randomWord) {
            currentWordOrder = [...Array(list.words.length).keys()].sort(() => Math.random() - 0.5);
        } else {
            currentWordOrder = [...Array(list.words.length).keys()];
        }
    }

    const wordIndex = currentWordOrder[currentWordIndex];
    const word = list.words[wordIndex];
    
    document.getElementById('wordEnglish').textContent = word.english;
    document.getElementById('wordChinese').textContent = word.chinese;
    updateDisplay();
}

// 更新显示
function updateDisplay() {
    settings.showChinese = document.getElementById('showChinese').checked;
    settings.showEnglish = document.getElementById('showEnglish').checked;
    
    const englishEl = document.getElementById('wordEnglish');
    const chineseEl = document.getElementById('wordChinese');
    
    englishEl.style.display = settings.showEnglish ? 'block' : 'none';
    chineseEl.style.display = settings.showChinese ? 'block' : 'none';
    
    saveData();
}

// 更新进度
function updateProgress() {
    if (!currentListId || !wordLists[currentListId]) {
        document.getElementById('learnedCount').textContent = '0';
        document.getElementById('remainingCount').textContent = '0';
        document.getElementById('progressFill').style.width = '0%';
        document.getElementById('progressFill').textContent = '0%';
        return;
    }

    const total = wordLists[currentListId].words.length;
    const learned = learnedWords.size;
    const remaining = total - learned;
    const percentage = total > 0 ? Math.round((learned / total) * 100) : 0;

    document.getElementById('learnedCount').textContent = learned;
    document.getElementById('remainingCount').textContent = remaining;
    document.getElementById('progressFill').style.width = percentage + '%';
    document.getElementById('progressFill').textContent = percentage + '%';
}

// 朗读单词
function speakWord(word, times = 1, interval = 1) {
    return new Promise((resolve) => {
        let count = 0;
        const speak = () => {
            if (count < times) {
                const utterance = new SpeechSynthesisUtterance(word);
                utterance.lang = 'en-US';
                utterance.rate = settings.speed;
                
                // 设置音色
                const voices = speechSynthesis.getVoices();
                const selectedVoice = voices.find(v => v.name === settings.voice) || voices[0];
                if (selectedVoice) {
                    utterance.voice = selectedVoice;
                }

                utterance.onend = () => {
                    count++;
                    if (count < times) {
                        setTimeout(speak, interval * 1000);
                    } else {
                        resolve();
                    }
                };
                speechSynthesis.speak(utterance);
            }
        };
        speak();
    });
}

// 上一个单词
function previousWord() {
    if (!currentListId || currentWordOrder.length === 0) return;
    currentWordIndex = (currentWordIndex - 1 + currentWordOrder.length) % currentWordOrder.length;
    loadCurrentWord();
    updateProgress();
    const word = wordLists[currentListId].words[currentWordOrder[currentWordIndex]];
    speakWord(word.english, 1, 0);
    saveData();
}

// 下一个单词
function nextWord() {
    if (!currentListId || currentWordOrder.length === 0) return;
    const word = wordLists[currentListId].words[currentWordOrder[currentWordIndex]];
    learnedWords.add(currentWordOrder[currentWordIndex]);
    currentWordIndex = (currentWordIndex + 1) % currentWordOrder.length;
    
    // 如果所有单词都学完了，重置
    if (learnedWords.size >= wordLists[currentListId].words.length) {
        currentWordIndex = 0;
        learnedWords.clear();
        currentWordOrder = [];
    }
    
    loadCurrentWord();
    updateProgress();
    speakWord(word.english, 1, 0);
    saveData();
}

// 重置进度
function resetProgress() {
    if (!currentListId) return;
    currentWordIndex = 0;
    learnedWords.clear();
    currentWordOrder = [];
    loadCurrentWord();
    updateProgress();
    saveData();
}

// 开始朗读
async function startReading() {
    if (!currentListId || !wordLists[currentListId] || wordLists[currentListId].words.length === 0) {
        alert('请先选择并加载单词列表');
        return;
    }

    if (isReading) {
        stopReading();
        return;
    }

    isReading = true;
    document.getElementById('startBtn').textContent = '停止朗读';
    document.getElementById('startBtn').classList.remove('btn-success');
    document.getElementById('startBtn').classList.add('btn-danger');

    settings.repeatCount = parseInt(document.getElementById('repeatCount').value);
    settings.repeatInterval = parseFloat(document.getElementById('repeatInterval').value);
    settings.autoNext = document.getElementById('autoNext').checked;
    saveData();

    // 如果所有单词都学完了，重置
    if (learnedWords.size >= wordLists[currentListId].words.length) {
        resetProgress();
    }

    while (isReading) {
        const word = wordLists[currentListId].words[currentWordOrder[currentWordIndex]];
        await speakWord(word.english, settings.repeatCount, settings.repeatInterval);
        
        if (!isReading) break;

        learnedWords.add(currentWordOrder[currentWordIndex]);
        
        if (settings.autoNext) {
            currentWordIndex = (currentWordIndex + 1) % currentWordOrder.length;
            
            // 如果所有单词都学完了，停止
            if (learnedWords.size >= wordLists[currentListId].words.length) {
                stopReading();
                alert('所有单词已朗读完毕！');
                resetProgress();
                break;
            }
            
            loadCurrentWord();
            updateProgress();
            saveData();
        } else {
            stopReading();
            break;
        }
    }
}

// 停止朗读
function stopReading() {
    isReading = false;
    speechSynthesis.cancel();
    if (readingTimeout) {
        clearTimeout(readingTimeout);
        readingTimeout = null;
    }
    document.getElementById('startBtn').textContent = '开始朗读';
    document.getElementById('startBtn').classList.remove('btn-danger');
    document.getElementById('startBtn').classList.add('btn-success');
}

// 单词管理
function openWordManagement() {
    document.getElementById('wordManagementModal').classList.add('show');
    renderListSelector();
    if (currentListId) {
        document.getElementById('listSelector').value = currentListId;
        selectList();
    }
}

function closeWordManagement() {
    document.getElementById('wordManagementModal').classList.remove('show');
}

function renderListSelector() {
    const selector = document.getElementById('listSelector');
    selector.innerHTML = '<option value="">请选择列表</option>';
    Object.keys(wordLists).forEach(listId => {
        const option = document.createElement('option');
        option.value = listId;
        option.textContent = wordLists[listId].name;
        selector.appendChild(option);
    });
}

function createNewList() {
    const name = document.getElementById('newListName').value.trim();
    if (!name) {
        alert('请输入列表名称');
        return;
    }
    const listId = 'list_' + Date.now();
    wordLists[listId] = {
        name: name,
        words: []
    };
    document.getElementById('newListName').value = '';
    renderListSelector();
    document.getElementById('listSelector').value = listId;
    selectList();
    saveData();
}

function selectList() {
    const listId = document.getElementById('listSelector').value;
    if (!listId) {
        document.getElementById('wordListText').value = '';
        document.getElementById('wordListDisplay').style.display = 'none';
        return;
    }

    const list = wordLists[listId];
    const wordsText = list.words.map(w => w.english + '@' + w.chinese).join('\n');
    document.getElementById('wordListText').value = wordsText;
    renderWordList(list.words);
}

function renderWordList(words) {
    allWordsForDisplay = words;
    currentPage = 1;
    renderWordListPage();
}

function renderWordListPage() {
    const container = document.getElementById('wordListItems');
    container.innerHTML = '';
    
    const totalPages = Math.ceil(allWordsForDisplay.length / itemsPerPage);
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = Math.min(startIndex + itemsPerPage, allWordsForDisplay.length);
    const currentWords = allWordsForDisplay.slice(startIndex, endIndex);
    
    currentWords.forEach((word, localIndex) => {
        const globalIndex = startIndex + localIndex;
        const item = document.createElement('div');
        item.className = 'word-item';
        const textDiv = document.createElement('div');
        textDiv.className = 'word-item-text';
        textDiv.innerHTML = '<strong>' + word.english + '</strong> - ' + word.chinese;
        const actionsDiv = document.createElement('div');
        actionsDiv.className = 'word-item-actions';
        const deleteBtn = document.createElement('button');
        deleteBtn.className = 'btn btn-small btn-danger';
        deleteBtn.textContent = '删除';
        deleteBtn.onclick = () => deleteWord(globalIndex);
        actionsDiv.appendChild(deleteBtn);
        item.appendChild(textDiv);
        item.appendChild(actionsDiv);
        container.appendChild(item);
    });
    
    // 显示/隐藏分页控件
    const pagination = document.getElementById('pagination');
    const wordListDisplay = document.getElementById('wordListDisplay');
    
    if (allWordsForDisplay.length > itemsPerPage) {
        pagination.style.display = 'flex';
        renderPagination(totalPages);
    } else {
        pagination.style.display = 'none';
    }
    
    // 显示单词列表区域
    wordListDisplay.style.display = allWordsForDisplay.length > 0 ? 'block' : 'none';
}

function renderPagination(totalPages) {
    const pageNumbers = document.getElementById('pageNumbers');
    const pageInfo = document.getElementById('pageInfo');
    const prevBtn = document.getElementById('prevPageBtn');
    const nextBtn = document.getElementById('nextPageBtn');
    
    pageNumbers.innerHTML = '';
    
    // 上一页按钮
    prevBtn.disabled = currentPage === 1;
    
    // 页码按钮
    const maxVisiblePages = 5;
    let startPage = Math.max(1, currentPage - Math.floor(maxVisiblePages / 2));
    let endPage = Math.min(totalPages, startPage + maxVisiblePages - 1);
    
    if (endPage - startPage < maxVisiblePages - 1) {
        startPage = Math.max(1, endPage - maxVisiblePages + 1);
    }
    
    if (startPage > 1) {
        const firstBtn = document.createElement('button');
        firstBtn.className = 'pagination-btn';
        firstBtn.textContent = '1';
        firstBtn.onclick = () => goToPage(1);
        pageNumbers.appendChild(firstBtn);
        
        if (startPage > 2) {
            const ellipsis = document.createElement('span');
            ellipsis.textContent = '...';
            ellipsis.style.padding = '8px 4px';
            pageNumbers.appendChild(ellipsis);
        }
    }
    
    for (let i = startPage; i <= endPage; i++) {
        const pageBtn = document.createElement('button');
        pageBtn.className = 'pagination-btn' + (i === currentPage ? ' active' : '');
        pageBtn.textContent = i;
        pageBtn.onclick = () => goToPage(i);
        pageNumbers.appendChild(pageBtn);
    }
    
    if (endPage < totalPages) {
        if (endPage < totalPages - 1) {
            const ellipsis = document.createElement('span');
            ellipsis.textContent = '...';
            ellipsis.style.padding = '8px 4px';
            pageNumbers.appendChild(ellipsis);
        }
        
        const lastBtn = document.createElement('button');
        lastBtn.className = 'pagination-btn';
        lastBtn.textContent = totalPages;
        lastBtn.onclick = () => goToPage(totalPages);
        pageNumbers.appendChild(lastBtn);
    }
    
    // 下一页按钮
    nextBtn.disabled = currentPage === totalPages;
    
    // 分页信息
    const startIndex = (currentPage - 1) * itemsPerPage + 1;
    const endIndex = Math.min(currentPage * itemsPerPage, allWordsForDisplay.length);
    pageInfo.textContent = `第 ${startIndex}-${endIndex} 条，共 ${allWordsForDisplay.length} 条`;
}

function goToPage(page) {
    const totalPages = Math.ceil(allWordsForDisplay.length / itemsPerPage);
    if (page >= 1 && page <= totalPages) {
        currentPage = page;
        renderWordListPage();
        // 滚动到顶部
        const wordListDisplay = document.getElementById('wordListDisplay');
        wordListDisplay.scrollTop = 0;
    }
}

function changePage(direction) {
    const totalPages = Math.ceil(allWordsForDisplay.length / itemsPerPage);
    const newPage = currentPage + direction;
    if (newPage >= 1 && newPage <= totalPages) {
        goToPage(newPage);
    }
}

function deleteWord(index) {
    const listId = document.getElementById('listSelector').value;
    if (!listId) return;
    
    // 从原始数组中删除
    wordLists[listId].words.splice(index, 1);
    
    // 重新渲染列表和分页
    const list = wordLists[listId];
    const wordsText = list.words.map(w => w.english + '@' + w.chinese).join('\n');
    document.getElementById('wordListText').value = wordsText;
    renderWordList(list.words);
    
    saveData();
}

function saveWordManagement() {
    const listId = document.getElementById('listSelector').value;
    if (!listId) {
        alert('请选择或创建一个列表');
        return;
    }

    const text = document.getElementById('wordListText').value.trim();
    const words = [];
    if (text) {
        const lines = text.split('\n');
        lines.forEach(line => {
            const trimmed = line.trim();
            if (trimmed) {
                const parts = trimmed.split('@');
                if (parts.length >= 2) {
                    words.push({
                        english: parts[0].trim(),
                        chinese: parts.slice(1).join('@').trim()
                    });
                }
            }
        });
    }

    wordLists[listId].words = words;
    renderWordList(words);
    
    // 如果当前列表被编辑，更新显示
    if (listId === currentListId) {
        currentWordOrder = [];
        loadCurrentWord();
        updateProgress();
    }
    
    renderListButtons();
    saveData();
    alert('保存成功！');
}

// 音色选择
let availableVoices = [];

function loadVoices() {
    availableVoices = speechSynthesis.getVoices();
    if (availableVoices.length === 0) {
        speechSynthesis.onvoiceschanged = () => {
            availableVoices = speechSynthesis.getVoices();
            renderVoiceOptions();
        };
    } else {
        renderVoiceOptions();
    }
}

function renderVoiceOptions() {
    const container = document.getElementById('voiceOptions');
    if (!container) return;
    container.innerHTML = '';
    
    // 过滤英文语音
    const englishVoices = availableVoices.filter(v => v.lang.startsWith('en'));
    
    englishVoices.forEach(voice => {
        const option = document.createElement('div');
        option.className = 'voice-option' + (voice.name === settings.voice ? ' selected' : '');
        option.textContent = voice.name + ' (' + voice.lang + ')';
        option.onclick = () => {
            document.querySelectorAll('.voice-option').forEach(el => el.classList.remove('selected'));
            option.classList.add('selected');
            settings.voice = voice.name;
        };
        container.appendChild(option);
    });
}

function openVoiceModal() {
    document.getElementById('voiceModal').classList.add('show');
    renderVoiceOptions();
}

function closeVoiceModal() {
    document.getElementById('voiceModal').classList.remove('show');
}

function saveVoiceSettings() {
    saveData();
    closeVoiceModal();
    alert('音色设置已保存！');
}

// 语速设置
const speedOptions = [
    { value: 0.5, label: '0.5x (很慢)' },
    { value: 0.75, label: '0.75x (较慢)' },
    { value: 1.0, label: '1.0x (正常)' },
    { value: 1.25, label: '1.25x (较快)' },
    { value: 1.5, label: '1.5x (很快)' }
];

function renderSpeedOptions() {
    const container = document.getElementById('speedOptions');
    container.innerHTML = '';
    speedOptions.forEach(option => {
        const el = document.createElement('div');
        el.className = 'speed-option' + (option.value === settings.speed ? ' selected' : '');
        el.textContent = option.label;
        el.onclick = () => {
            document.querySelectorAll('.speed-option').forEach(e => e.classList.remove('selected'));
            el.classList.add('selected');
            settings.speed = option.value;
        };
        container.appendChild(el);
    });
}

function openSpeedModal() {
    document.getElementById('speedModal').classList.add('show');
    renderSpeedOptions();
}

function closeSpeedModal() {
    document.getElementById('speedModal').classList.remove('show');
}

function saveSpeedSettings() {
    saveData();
    closeSpeedModal();
    alert('语速设置已保存！');
}

// 页面加载时初始化
window.addEventListener('load', init);

