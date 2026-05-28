/* ===========================
   sort-viz — メインスクリプト
   =========================== */

(function () {
  'use strict';

  // ---- DOM refs ----
  const barsContainer = document.getElementById('bars-container');
  const algoSelect = document.getElementById('algo-select');
  const sizeSlider = document.getElementById('array-size');
  const sizeDisplay = document.getElementById('size-display');
  const speedSlider = document.getElementById('speed');
  const speedDisplay = document.getElementById('speed-display');
  const modeAuto = document.getElementById('mode-auto');
  const modeStep = document.getElementById('mode-step');
  const btnGenerate = document.getElementById('btn-generate');
  const btnManual = document.getElementById('btn-manual');
  const btnStart = document.getElementById('btn-start');
  const btnPause = document.getElementById('btn-pause');
  const btnStep = document.getElementById('btn-step');
  const btnReset = document.getElementById('btn-reset');
  const statusText = document.getElementById('status-text');
  const comparisonsDisplay = document.getElementById('comparisons-display');
  const swapsDisplay = document.getElementById('swaps-display');
  const timeAvgEl = document.getElementById('time-avg');
  const timeWorstEl = document.getElementById('time-worst');
  const spaceComplexityEl = document.getElementById('space-complexity');
  const stabilityEl = document.getElementById('stability');
  const complexityDesc = document.getElementById('complexity-desc');

  // ---- State ----
  let array = [];
  let bars = [];
  let sorting = false;
  let paused = false;
  let stepMode = false;
  let comparisons = 0;
  let swaps = 0;
  let animationQueue = [];
  let animationTimer = null;

  // ---- Algorithm complexity data ----
  const algoInfo = {
    bubble: {
      timeAvg: 'O(n\u00b2)', timeWorst: 'O(n\u00b2)', space: 'O(1)', stable: '安定',
      desc: '隣り合う要素を順番に比較\u30fb交換し、最大値を右端に浮かび上がらせる。最も基本的なソート。'
    },
    selection: {
      timeAvg: 'O(n\u00b2)', timeWorst: 'O(n\u00b2)', space: 'O(1)', stable: '不安定',
      desc: '未ソート部分から最小値を選び、先頭と交換。シンプルだが効率は悪い。'
    },
    insertion: {
      timeAvg: 'O(n\u00b2)', timeWorst: 'O(n\u00b2)', space: 'O(1)', stable: '安定',
      desc: '未ソートの要素をソート済み部分の適切な位置に挿入。ほぼ整列済みのデータに強い。'
    },
    merge: {
      timeAvg: 'O(n log n)', timeWorst: 'O(n log n)', space: 'O(n)', stable: '安定',
      desc: '配列を半分に分割し、ソート後にマージ。安定で高速だが、追加メモリが必要。'
    },
    quick: {
      timeAvg: 'O(n log n)', timeWorst: 'O(n\u00b2)', space: 'O(log n)', stable: '不安定',
      desc: 'ピボットを基準に配列を分割し、再帰的にソート。平均的に高速だが、最悪ケースで O(n\u00b2) となる。'
    }
  };

  // ---- Generate array ----
  function generateArray(size) {
    array = [];
    for (let i = 0; i < size; i++) {
      array.push(Math.floor(Math.random() * 200) + 10);
    }
  }

  // ---- Manual input (bug fix: removed .then()) ----
  function manualInput() {
    if (sorting) return;
    const input = prompt('値をカンマ区切りで入力（例: 5,3,8,1,4）:', '');
    if (!input) return;
    const arr = input.split(',').map(function(v) {
      var n = parseInt(v.trim(), 10);
      return isNaN(n) ? null : n;
    }).filter(function(v) { return v !== null; });
    if (arr.length > 0) {
      array = arr;
      sizeSlider.value = arr.length;
      sizeDisplay.textContent = arr.length;
      comparisons = 0;
      swaps = 0;
      resetBarStyles();
      renderBars();
      updateStats();
      setStatus('手動入力: ' + arr.length + ' 個の要素');
    }
  }

  // ---- Render bars ----
  function renderBars() {
    barsContainer.innerHTML = '';
    bars = [];
    var maxVal = Math.max.apply(null, array);
    if (maxVal === 0) maxVal = 1;
    array.forEach(function(val) {
      var bar = document.createElement('div');
      bar.className = 'bar';
      bar.style.height = ((val / maxVal) * 100) + '%';
      barsContainer.appendChild(bar);
      bars.push(bar);
    });
  }

  // ---- Update complexity info ----
  function updateComplexityInfo(algo) {
    var info = algoInfo[algo];
    if (!info) return;
    timeAvgEl.textContent = info.timeAvg;
    timeWorstEl.textContent = info.timeWorst;
    spaceComplexityEl.textContent = info.space;
    stabilityEl.textContent = info.stable;
    complexityDesc.textContent = info.desc;
  }

  // ---- Update UI stats ----
  function updateStats() {
    comparisonsDisplay.textContent = '比較: ' + comparisons;
    swapsDisplay.textContent = '交換: ' + swaps;
  }

  // ---- Set status ----
  function setStatus(msg) {
    statusText.textContent = msg;
  }

  // ---- Speed helpers ----
  function getDelay() {
    var speed = parseInt(speedSlider.value, 10);
    return Math.max(5, 200 - (speed - 1) * (195 / 9));
  }

  function updateSpeedLabel() {
    var val = parseInt(speedSlider.value, 10);
    var labels = ['超低速', '低速', '低速', 'やや低速', '中', '中', 'やや高速', '高速', '高速', '超高速'];
    speedDisplay.textContent = labels[val - 1] || '中';
  }

  // ---- Animation queue ----
  function enqueueAnimation(fn) {
    animationQueue.push(fn);
  }

  function processQueue() {
    if (animationTimer) {
      clearTimeout(animationTimer);
      animationTimer = null;
    }

    if (paused || sorting === false) {
      return;
    }

    if (animationQueue.length === 0) {
      if (sorting) {
        finishSort();
      }
      return;
    }

    var fn = animationQueue.shift();
    fn();

    if (stepMode) {
      return;
    }

    animationTimer = setTimeout(processQueue, getDelay());
  }

  function clearQueue() {
    animationQueue = [];
    if (animationTimer) {
      clearTimeout(animationTimer);
      animationTimer = null;
    }
  }

  function resetBarStyles() {
    bars.forEach(function(b) { b.className = 'bar'; });
  }

  function finishSort() {
    sorting = false;
    paused = false;
    btnStart.disabled = true;
    btnPause.disabled = true;
    btnPause.textContent = '\u23F8 \u4E00\u6642\u505C\u6B62';
    btnStep.disabled = true;
    btnReset.disabled = false;
    btnGenerate.disabled = false;
    btnManual.disabled = false;
    sizeSlider.disabled = false;
    algoSelect.disabled = false;
    speedSlider.disabled = false;
    modeAuto.disabled = false;
    modeStep.disabled = false;
    setStatus('\u2705 \u30BD\u30FC\u30C8\u5B8C\u4E86\uFF01 \u6BD4\u8F03: ' + comparisons + ' \u56DE, \u4EA4\u63DB: ' + swaps + ' \u56DE');

    bars.forEach(function(b) {
      b.className = 'bar sorted';
    });
  }

  // ---- Start sort ----
  function startSort() {
    if (sorting) return;

    resetBarStyles();
    comparisons = 0;
    swaps = 0;
    updateStats();
    clearQueue();

    var algo = algoSelect.value;
    sorting = true;
    paused = false;
    stepMode = modeStep.checked;
    setStatus('\u23F3 \u30BD\u30FC\u30C8\u5B9F\u884C\u4E2D...');

    btnStart.disabled = true;
    btnPause.disabled = false;
    btnStep.disabled = !stepMode;
    btnReset.disabled = true;
    btnGenerate.disabled = true;
    btnManual.disabled = true;
    sizeSlider.disabled = true;
    algoSelect.disabled = true;
    speedSlider.disabled = true;
    modeAuto.disabled = true;
    modeStep.disabled = true;

    var arrCopy = array.slice();
    switch (algo) {
      case 'bubble': bubbleSort(arrCopy); break;
      case 'selection': selectionSort(arrCopy); break;
      case 'insertion': insertionSort(arrCopy); break;
      case 'merge': mergeSort(arrCopy, 0, arrCopy.length - 1); break;
      case 'quick': quickSort(arrCopy, 0, arrCopy.length - 1); break;
    }

    processQueue();
  }

  // ---- Pause / Resume ----
  function togglePause() {
    if (!sorting) return;
    paused = !paused;
    btnPause.textContent = paused ? '\u25B6 \u518D\u958B' : '\u23F8 \u4E00\u6642\u505C\u6B62';
    setStatus(paused ? '\u23F8 \u4E00\u6642\u505C\u6B62\u4E2D' : '\u23F3 \u30BD\u30FC\u30C8\u5B9F\u884C\u4E2D...');

    if (!paused && !stepMode) {
      processQueue();
    }
  }

  // ---- Step ----
  function doStep() {
    if (!sorting || !stepMode || paused) return;
    processQueue();
  }

  // ---- Reset ----
  function resetSort() {
    sorting = false;
    paused = false;
    clearQueue();
    resetBarStyles();
    comparisons = 0;
    swaps = 0;
    updateStats();
    array = [];
    generateArray(parseInt(sizeSlider.value, 10));
    renderBars();
    setStatus('\u30EA\u30BB\u30C3\u30C8\u3057\u307E\u3057\u305F\u3002\u300C\u958B\u59CB\u300D\u3092\u62BC\u3057\u3066\u30BD\u30FC\u30C8\u3092\u5B9F\u884C');

    btnStart.disabled = false;
    btnPause.disabled = true;
    btnPause.textContent = '\u23F8 \u4E00\u6642\u505C\u6B62';
    btnStep.disabled = true;
    btnReset.disabled = true;
    btnGenerate.disabled = false;
    btnManual.disabled = false;
    sizeSlider.disabled = false;
    algoSelect.disabled = false;
    speedSlider.disabled = false;
    modeAuto.disabled = false;
    modeStep.disabled = false;
  }

  // ---- ================== Algorithms ================== ----

  // --- Bubble Sort ---
  function bubbleSort(arr) {
    var n = arr.length;
    for (var i = 0; i < n - 1; i++) {
      for (var j = 0; j < n - i - 1; j++) {
        var aIdx = j;
        var bIdx = j + 1;
        (function(ai, bi) {
          enqueueAnimation(function() {
            bars[ai].className = 'bar comparing';
            bars[bi].className = 'bar comparing';
          });
          enqueueAnimation(function() {
            comparisons++;
            updateStats();
            if (arr[ai] > arr[bi]) {
              var tmp = arr[ai]; arr[ai] = arr[bi]; arr[bi] = tmp;
              array[ai] = arr[ai]; array[bi] = arr[bi];
              swaps++;
              updateStats();
              var maxVal = Math.max.apply(null, array);
              if (maxVal === 0) maxVal = 1;
              bars[ai].className = 'bar swapping';
              bars[bi].className = 'bar swapping';
              bars[ai].style.height = ((array[ai] / maxVal) * 100) + '%';
              bars[bi].style.height = ((array[bi] / maxVal) * 100) + '%';
            } else {
              bars[ai].className = 'bar';
              bars[bi].className = 'bar';
            }
          });
          enqueueAnimation(function() {
            if (bi === n - i - 1) {
              bars[bi].className = 'bar sorted';
            } else {
              bars[ai].className = 'bar';
              bars[bi].className = 'bar';
            }
          });
        })(aIdx, bIdx);
      }
      (function(idx) {
        enqueueAnimation(function() {
          bars[n - idx - 1].className = 'bar sorted';
        });
      })(i);
    }
    enqueueAnimation(function() {
      bars[0].className = 'bar sorted';
    });
  }

  // --- Selection Sort ---
  function selectionSort(arr) {
    var n = arr.length;
    for (var i = 0; i < n - 1; i++) {
      var minIdx = i;
      for (var j = i + 1; j < n; j++) {
        (function(ii, mi) {
          enqueueAnimation(function() {
            bars[mi].className = 'bar comparing';
            bars[ii].className = 'bar comparing';
          });
          enqueueAnimation(function() {
            comparisons++;
            updateStats();
            if (arr[ii] < arr[mi]) {
              bars[mi].className = 'bar';
              minIdx = ii;
              bars[minIdx].className = 'bar comparing';
            } else {
              bars[ii].className = 'bar';
            }
          });
        })(j, minIdx);
      }
      (function(fi, mi) {
        enqueueAnimation(function() {
          bars[fi].className = 'bar swapping';
          bars[mi].className = 'bar swapping';
        });
        if (mi !== fi) {
          enqueueAnimation(function() {
            var tmp = arr[fi]; arr[fi] = arr[mi]; arr[mi] = tmp;
            array[fi] = arr[fi]; array[mi] = arr[mi];
            swaps++;
            updateStats();
            var maxVal = Math.max.apply(null, array);
            if (maxVal === 0) maxVal = 1;
            bars[fi].style.height = ((array[fi] / maxVal) * 100) + '%';
            bars[mi].style.height = ((array[mi] / maxVal) * 100) + '%';
            bars[fi].className = 'bar swapping';
            bars[mi].className = 'bar';
          });
        }
        enqueueAnimation(function() {
          bars[fi].className = 'bar sorted';
        });
      })(i, minIdx);
    }
    enqueueAnimation(function() {
      bars[n - 1].className = 'bar sorted';
    });
  }

  // --- Insertion Sort ---
  function insertionSort(arr) {
    var n = arr.length;
    for (var i = 1; i < n; i++) {
      (function(ii) {
        var key = arr[ii];
        var j;
        enqueueAnimation(function() {
          bars[ii].className = 'bar comparing';
        });
        for (j = ii - 1; j >= 0 && arr[j] > key; j--) {
          (function(jj) {
            enqueueAnimation(function() {
              comparisons++;
              updateStats();
              arr[jj + 1] = arr[jj];
              array[jj + 1] = array[jj];
              swaps++;
              updateStats();
              var maxVal = Math.max.apply(null, array);
              if (maxVal === 0) maxVal = 1;
              bars[jj + 1].style.height = ((array[jj + 1] / maxVal) * 100) + '%';
              bars[jj + 1].className = 'bar swapping';
            });
          })(j);
        }
        var insertPos = j + 1;
        enqueueAnimation(function() {
          arr[insertPos] = key;
          array[insertPos] = key;
          var maxVal = Math.max.apply(null, array);
          if (maxVal === 0) maxVal = 1;
          bars[insertPos].style.height = ((key / maxVal) * 100) + '%';
          bars[insertPos].className = 'bar';
        });
        for (var k = 0; k <= ii; k++) {
          (function(kk) {
            enqueueAnimation(function() {
              bars[kk].className = 'bar sorted';
            });
          })(k);
        }
      })(i);
    }
  }

  // --- Merge Sort ---
  function mergeSort(arr, left, right) {
    if (left >= right) return;
    var mid = Math.floor((left + right) / 2);
    mergeSort(arr, left, mid);
    mergeSort(arr, mid + 1, right);
    merge(arr, left, mid, right);
  }

  function merge(arr, left, mid, right) {
    var leftArr = arr.slice(left, mid + 1);
    var rightArr = arr.slice(mid + 1, right + 1);
    var i = 0, j = 0, k = left;

    while (i < leftArr.length && j < rightArr.length) {
      var ci = left + i;
      var cj = mid + 1 + j;
      var ck = k;
      (function(cii, cjj, ckk) {
        enqueueAnimation(function() {
          bars[cii].className = 'bar comparing';
          bars[cjj].className = 'bar comparing';
        });
        enqueueAnimation(function() {
          comparisons++;
          updateStats();
          if (leftArr[i] <= rightArr[j]) {
            arr[ckk] = leftArr[i];
            array[ckk] = leftArr[i];
            i++;
          } else {
            arr[ckk] = rightArr[j];
            array[ckk] = rightArr[j];
            j++;
          }
          swaps++;
          updateStats();
          var maxVal = Math.max.apply(null, array);
          if (maxVal === 0) maxVal = 1;
          bars[ckk].style.height = ((array[ckk] / maxVal) * 100) + '%';
          bars[ckk].className = 'bar swapping';
          if (cii !== ckk) bars[cii].className = 'bar';
          if (cjj !== ckk) bars[cjj].className = 'bar';
        });
      })(ci, cj, ck);
      k++;
    }

    while (i < leftArr.length) {
      (function(ckk) {
        enqueueAnimation(function() {
          arr[ckk] = leftArr[i];
          array[ckk] = leftArr[i];
          i++;
          swaps++;
          updateStats();
          var maxVal = Math.max.apply(null, array);
          if (maxVal === 0) maxVal = 1;
          bars[ckk].style.height = ((array[ckk] / maxVal) * 100) + '%';
          bars[ckk].className = 'bar swapping';
        });
      })(k);
      k++;
    }

    while (j < rightArr.length) {
      (function(ckk) {
        enqueueAnimation(function() {
          arr[ckk] = rightArr[j];
          array[ckk] = rightArr[j];
          j++;
          swaps++;
          updateStats();
          var maxVal = Math.max.apply(null, array);
          if (maxVal === 0) maxVal = 1;
          bars[ckk].style.height = ((array[ckk] / maxVal) * 100) + '%';
          bars[ckk].className = 'bar swapping';
        });
      })(k);
      k++;
    }

    for (var idx = left; idx <= right; idx++) {
      (function(ii) {
        enqueueAnimation(function() {
          bars[ii].className = 'bar sorted';
        });
      })(idx);
    }
  }

  // --- Quick Sort ---
  function quickSort(arr, low, high) {
    if (low >= high) return;
    var pi = partition(arr, low, high);
    quickSort(arr, low, pi - 1);
    quickSort(arr, pi + 1, high);

    for (var i = low; i <= high; i++) {
      (function(ii) {
        enqueueAnimation(function() {
          bars[ii].className = 'bar sorted';
        });
      })(i);
    }
  }

  function partition(arr, low, high) {
    var pivot = arr[high];
    var i = low - 1;

    enqueueAnimation(function() {
      bars[high].className = 'bar pivot';
    });

    for (var j = low; j < high; j++) {
      (function(jj) {
        enqueueAnimation(function() {
          bars[jj].className = 'bar comparing';
        });
        comparisons++;
        enqueueAnimation(function() {
          updateStats();
          if (arr[jj] <= pivot) {
            i++;
            var tmp = arr[i]; arr[i] = arr[jj]; arr[jj] = tmp;
            array[i] = arr[i]; array[jj] = arr[jj];
            swaps++;
            updateStats();
            var maxVal = Math.max.apply(null, array);
            if (maxVal === 0) maxVal = 1;
            bars[i].style.height = ((array[i] / maxVal) * 100) + '%';
            bars[jj].style.height = ((array[jj] / maxVal) * 100) + '%';
            bars[i].className = 'bar swapping';
            bars[jj].className = 'bar swapping';
          } else {
            bars[jj].className = 'bar';
          }
        });
      })(j);
    }

    var pi = i + 1;
    enqueueAnimation(function() {
      var tmp = arr[pi]; arr[pi] = arr[high]; arr[high] = tmp;
      array[pi] = arr[pi]; array[high] = arr[high];
      swaps++;
      updateStats();
      var maxVal = Math.max.apply(null, array);
      if (maxVal === 0) maxVal = 1;
      bars[pi].style.height = ((array[pi] / maxVal) * 100) + '%';
      bars[high].style.height = ((array[high] / maxVal) * 100) + '%';
      bars[pi].className = 'bar swapping';
      bars[high].className = 'bar';
    });

    return pi;
  }

  // ---- Init ----
  function init() {
    var size = parseInt(sizeSlider.value, 10);
    generateArray(size);
    renderBars();
    updateComplexityInfo(algoSelect.value);
    updateSpeedLabel();
    updateStats();
    setStatus('準備完了 — 「開始」を押してソートを実行');

    // Event listeners
    sizeSlider.addEventListener('input', function() {
      var s = parseInt(sizeSlider.value, 10);
      sizeDisplay.textContent = s;
      if (!sorting) {
        generateArray(s);
        renderBars();
        resetSort();
      }
    });

    speedSlider.addEventListener('input', updateSpeedLabel);

    algoSelect.addEventListener('change', function() {
      updateComplexityInfo(algoSelect.value);
      if (!sorting) {
        setStatus('準備完了 — 「開始」を押してソートを実行');
      }
    });

    modeAuto.addEventListener('change', function() {
      stepMode = false;
      if (!sorting) {
        btnStep.disabled = true;
      }
    });

    modeStep.addEventListener('change', function() {
      stepMode = modeStep.checked;
      if (sorting) {
        btnStep.disabled = !stepMode;
      } else {
        btnStep.disabled = true;
      }
    });

    btnGenerate.addEventListener('click', function() {
      if (!sorting) {
        generateArray(parseInt(sizeSlider.value, 10));
        renderBars();
        updateStats();
        setStatus('再生成しました。「開始」を押してソートを実行');
      }
    });

    btnManual.addEventListener('click', manualInput);

    btnStart.addEventListener('click', startSort);
    btnPause.addEventListener('click', togglePause);
    btnStep.addEventListener('click', doStep);
    btnReset.addEventListener('click', resetSort);
  }

  document.addEventListener('DOMContentLoaded', init);
})();