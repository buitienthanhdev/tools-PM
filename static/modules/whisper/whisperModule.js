/* ============================================================
   Whisper Speech-to-Text Module Plugin (Upgraded)
   + Live Browser Microphone Recording (MediaRecorder)
   + Segment Search Filter
   + 1-Click AI Meeting Summary / Action Items / Translation
   + Word (.docx) / SRT / VTT / TXT Export + Cross-Module Handoff (VoxCPM / GenReport / Chat)
   ============================================================ */

import { whisperService } from '../../services/whisperService.js';
import { eventBus } from '../../stores/eventBus.js';
import { router } from '../../js/router.js';
import { workspaceStore } from '../../stores/workspaceStore.js';
import { jobTracker } from '../../services/jobTracker.js';
import { pageHero, panelHead, svgIcon } from '../../components/pageHero.js';

export const whisperModule = {
  id: 'whisper',
  name: 'Whisper Speech AI',
  route: '/Whisper',
  icon: '🎙️',
  category: 'Speech AI',
  description: 'Bóc băng âm thanh, thu âm trực tiếp, tóm tắt biên bản họp AI và xuất phụ đề / Word bằng OpenAI Whisper GPU.',
  status: 'active',

  state: {
    selectedFile: null,
    resultData: null,
    aiSummary: '',
    searchQuery: '',
    isProcessing: false,
    isSummarizing: false,
    recorder: null,
    recStream: null,
    recChunks: [],
    recTimer: null,
    recSec: 0,
    unsubscribe: null,
  },

  render(containerEl) {
    this._stopRecording(true);
    this.state.selectedFile = null;
    this.state.searchQuery = '';

    containerEl.innerHTML = `
      ${pageHero(this, {
        title: 'Bóc băng <span class="thin">giọng nói</span> & Biên bản họp AI',
        sub: 'Tải file âm thanh/video hoặc thu âm trực tiếp từ Micro. Whisper GPU chép lời kèm mốc thời gian, AI tóm tắt biên bản họp và xuất DOCX, SRT, VTT, TXT.',
        word: 'Whisper',
        meta: ['GPU CUDA', 'Thu âm trực tiếp', 'AI Biên bản họp & DOCX'],
      })}

      <div class="mp-body">
        <div class="mp-grid">
          <div class="mp-panel">
            ${panelHead('01', 'Nguồn âm', '& Cấu hình')}

            <div class="form-group">
              <label class="form-label">Tải file hoặc Thu âm trực tiếp</label>
              <div class="mp-drop" id="whisperDropzone">
                <div class="mp-drop-ic">${svgIcon('music', 22)}</div>
                <div class="mp-drop-title" id="dropzoneTitle">Kéo thả file vào đây hoặc <u>chọn file</u></div>
                <div class="mp-drop-sub">MP3, WAV, M4A, FLAC, OGG, MP4, WebM</div>
                <input type="file" id="whisperFileInput" hidden accept=".mp3,.wav,.m4a,.flac,.ogg,.mp4,.webm" />
              </div>
              <div style="display:flex;gap:8px;align-items:center;margin-top:10px;">
                <button type="button" class="btn btn-secondary btn-sm" id="btnMicRecord" style="flex:1;justify-content:center;">
                  🎙️ Thu âm trực tiếp từ Micro
                </button>
                <span id="micTimerBadge" class="mac-nav-badge" style="display:none;color:var(--rose,#e11d48);font-weight:700;">● 00:00</span>
              </div>
            </div>

            <div class="form-group">
              <label class="form-label" for="whisperEngine">Công cụ chép lời</label>
              <select class="form-select" id="whisperEngine">
                <option value="tinyasr">TinyASR — tốt nhất cho tiếng Việt, không cần GPU</option>
                <option value="whisper">Whisper — nhiều ngôn ngữ, dịch được sang tiếng Anh</option>
              </select>
            </div>

            <div class="form-group" id="whisperModelGroup">
              <label class="form-label">Mô hình AI</label>
              <select class="form-select" id="whisperModel">
                <option value="turbo" selected>Turbo — nhanh & chính xác nhất (khuyên dùng)</option>
                <option value="tiny">Tiny — rất nhanh, nhẹ nhất</option>
                <option value="base">Base — cân bằng cho bài test nhanh</option>
                <option value="small">Small — độ chính xác tốt</option>
                <option value="medium">Medium — chính xác cao, dịch tốt</option>
                <option value="large">Large — chính xác cao nhất</option>
              </select>
            </div>

            <div class="form-group">
              <label class="form-label">Ngôn ngữ</label>
              <select class="form-select" id="whisperLang">
                <option value="vi" selected>Tiếng Việt</option>
                <option value="auto">Tự nhận diện</option>
                <option value="en">Tiếng Anh</option>
                <option value="zh">Tiếng Trung</option>
                <option value="ja">Tiếng Nhật</option>
                <option value="ko">Tiếng Hàn</option>
              </select>
            </div>

            <div class="form-group">
              <label class="form-label">Tác vụ</label>
              <select class="form-select" id="whisperTask">
                <option value="transcribe" selected>Transcribe — chép lại đúng ngôn ngữ gốc</option>
                <option value="translate">Translate — dịch thẳng sang tiếng Anh</option>
              </select>
            </div>

            <button class="btn btn-primary btn-block btn-lg" id="btnStartTranscribe" disabled>
              ${svgIcon('spark', 18, 2)} Bắt đầu bóc băng
            </button>
          </div>

          <div class="mp-panel flex">
            ${panelHead('02', 'Kết quả', '& Xử lý thông minh', `
              <span id="exportGroup" style="display:contents">
                <button class="btn btn-secondary btn-sm" id="btnCopyText">${svgIcon('copy', 14, 2)} Copy</button>
                <button class="btn btn-secondary btn-sm" id="btnExportDocx">${svgIcon('file', 14, 2)} Word (.docx)</button>
                <button class="btn btn-secondary btn-sm" id="btnExportTxt">TXT</button>
                <button class="btn btn-secondary btn-sm" id="btnExportSrt">SRT</button>
                <button class="btn btn-secondary btn-sm" id="btnExportVtt">VTT</button>
              </span>`)}

            <div id="whisperAiToolbar" style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:10px;">
              <select class="form-select" id="whisperSumMode" style="width:auto;min-width:190px;height:32px;padding:0 10px;font-size:12.5px;">
                <option value="meeting_minutes">📋 Biên bản họp & Action Items</option>
                <option value="bullet_summary">✨ Tóm tắt ý chính ngắn gọn</option>
                <option value="translate_vi">🇻🇳 Dịch toàn bộ sang Tiếng Việt</option>
                <option value="translate_en">🇬🇧 Dịch toàn bộ sang Tiếng Anh</option>
              </select>
              <button type="button" class="btn btn-primary btn-sm" id="btnAiSummarize" data-gpu="llm">✨ Chạy AI Tổng hợp</button>
              <button type="button" class="btn btn-secondary btn-sm" id="btnSendToVox" data-gpu="voxcpm" title="Chuyển văn bản sang VoxCPM để lồng tiếng">🔊 Đọc giọng AI</button>
              <button type="button" class="btn btn-secondary btn-sm" id="btnSendToGenReport" title="Đưa nội dung sang Báo cáo tiến độ">📄 Lập GenReport</button>
              <input type="search" class="form-input" id="whisperSegSearch" placeholder="Tìm từ khóa trong phụ đề…" style="flex:1;min-width:160px;height:32px;font-size:12.5px;" />
            </div>

            <div class="mp-progress" id="progressArea" style="display:none;">
              <div class="mp-progress-msg" id="progressText">Đang xử lý...</div>
              <div class="progress-bar-bg"><div class="progress-bar-fill" id="progressBar"></div></div>
            </div>

            <audio id="whisperAudio" controls style="width:100%;display:none;margin-bottom:10px;"></audio>

            <div id="whisperAiSummaryBox" style="display:none;margin-bottom:12px;padding:12px 14px;border-radius:10px;border:1px solid var(--border-accent,var(--border-primary));background:var(--bg-subtle,rgba(36,99,235,0.05));font-size:13.5px;line-height:1.6;white-space:pre-wrap;"></div>

            <div class="mp-output result-box" id="resultText" style="min-height:380px;max-height:580px;">
              <div class="mp-empty">
                <div class="mp-drop-ic">${svgIcon('text', 22)}</div>
                Chưa có dữ liệu. Chọn file hoặc bấm “Thu âm trực tiếp từ Micro”.
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    this.bindEvents(containerEl);
    this.restoreLatestJob(containerEl);
  },

  _stopRecording(silent = false) {
    if (this.state.recTimer) {
      clearInterval(this.state.recTimer);
      this.state.recTimer = null;
    }
    if (this.state.recorder && this.state.recorder.state !== 'inactive') {
      try { this.state.recorder.stop(); } catch { /* ignore */ }
    }
    if (this.state.recStream) {
      this.state.recStream.getTracks().forEach((t) => t.stop());
      this.state.recStream = null;
    }
    this.state.recorder = null;
    if (!silent) this.state.recSec = 0;
  },

  restoreLatestJob(containerEl) {
    const latest = jobTracker.getLatestJobForModule('whisper');
    const progressArea = containerEl.querySelector('#progressArea');
    const progressBar = containerEl.querySelector('#progressBar');
    const progressText = containerEl.querySelector('#progressText');
    const resultText = containerEl.querySelector('#resultText');

    if (latest?.status === 'completed' && latest.result) {
      this.state.resultData = latest.result;
      this.renderResult(latest.result, resultText);
    } else if (latest?.status === 'queued' || latest?.status === 'processing') {
      this.state.isProcessing = true;
      if (progressArea) progressArea.style.display = 'block';
      if (progressBar) progressBar.style.width = `${latest.progress || 10}%`;
      if (progressText) progressText.textContent = latest.message || 'Đang bóc băng ngầm...';
    }

    if (this.state.unsubscribe) this.state.unsubscribe();
    this.state.unsubscribe = jobTracker.subscribe((job) => {
      if (job?.module !== 'whisper') return;
      if (job.status === 'processing' || job.status === 'queued') {
        if (progressArea) progressArea.style.display = 'block';
        if (progressBar) progressBar.style.width = `${job.progress || 10}%`;
        if (progressText) progressText.textContent = job.message || 'Đang bóc băng...';
      } else if (job.status === 'completed' && job.result) {
        this.state.isProcessing = false;
        if (progressArea) progressArea.style.display = 'none';
        const btnStart = containerEl.querySelector('#btnStartTranscribe');
        if (btnStart) btnStart.disabled = false;
        this.state.resultData = job.result;
        this.state.aiSummary = '';
        const sumBox = containerEl.querySelector('#whisperAiSummaryBox');
        if (sumBox) sumBox.style.display = 'none';
        this.renderResult(job.result, resultText);
      } else if (job.status === 'failed') {
        this.state.isProcessing = false;
        if (progressArea) progressArea.style.display = 'none';
        const btnStart = containerEl.querySelector('#btnStartTranscribe');
        if (btnStart) btnStart.disabled = false;
        if (resultText) resultText.textContent = `❌ Lỗi: ${job.message}`;
      }
    });
  },

  bindEvents(containerEl) {
    const dropzone = containerEl.querySelector('#whisperDropzone');
    const fileInput = containerEl.querySelector('#whisperFileInput');
    const btnStart = containerEl.querySelector('#btnStartTranscribe');
    const dropzoneTitle = containerEl.querySelector('#dropzoneTitle');
    const btnMic = containerEl.querySelector('#btnMicRecord');
    const timerBadge = containerEl.querySelector('#micTimerBadge');

    if (dropzone && fileInput) {
      dropzone.addEventListener('click', () => fileInput.click());
      dropzone.addEventListener('dragover', (e) => { e.preventDefault(); dropzone.classList.add('drag-over'); });
      dropzone.addEventListener('dragleave', () => dropzone.classList.remove('drag-over'));
      dropzone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropzone.classList.remove('drag-over');
        if (e.dataTransfer.files.length > 0) this.handleFile(e.dataTransfer.files[0], dropzoneTitle, btnStart);
      });
      fileInput.addEventListener('change', (e) => {
        if (e.target.files[0]) this.handleFile(e.target.files[0], dropzoneTitle, btnStart);
      });
    }

    // Live Browser Microphone Recording
    btnMic?.addEventListener('click', async () => {
      if (this.state.recorder && this.state.recorder.state === 'recording') {
        this.state.recorder.stop();
        return;
      }
      if (!navigator.mediaDevices?.getUserMedia) {
        eventBus.emit('toast:show', { message: 'Trình duyệt không hỗ trợ thu âm Micro (cần HTTPS hoặc localhost).', type: 'error' });
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        this.state.recStream = stream;
        this.state.recChunks = [];
        const mime = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '';
        const rec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
        this.state.recorder = rec;
        this.state.recSec = 0;

        btnMic.textContent = '⏹️ Dừng thu âm & Nạp file';
        if (timerBadge) { timerBadge.style.display = 'inline-flex'; timerBadge.textContent = '● 00:00'; }
        this.state.recTimer = setInterval(() => {
          this.state.recSec += 1;
          const mm = String(Math.floor(this.state.recSec / 60)).padStart(2, '0');
          const ss = String(this.state.recSec % 60).padStart(2, '0');
          if (timerBadge) timerBadge.textContent = `● ${mm}:${ss}`;
        }, 1000);

        rec.ondataavailable = (ev) => { if (ev.data && ev.data.size > 0) this.state.recChunks.push(ev.data); };
        rec.onstop = () => {
          if (this.state.recTimer) clearInterval(this.state.recTimer);
          this.state.recTimer = null;
          if (this.state.recStream) {
            this.state.recStream.getTracks().forEach((t) => t.stop());
            this.state.recStream = null;
          }
          btnMic.textContent = '🎙️ Thu âm trực tiếp từ Micro';
          if (timerBadge) timerBadge.style.display = 'none';
          const blob = new Blob(this.state.recChunks, { type: rec.mimeType || 'audio/webm' });
          const ext = (rec.mimeType || '').includes('ogg') ? 'ogg' : 'webm';
          const file = new File([blob], `mic_recording_${Date.now()}.${ext}`, { type: blob.type });
          this.handleFile(file, dropzoneTitle, btnStart);
          eventBus.emit('toast:show', { message: 'Đã thu âm xong! Bấm "Bắt đầu bóc băng" để xử lý.', type: 'success' });
        };
        rec.start();
      } catch (err) {
        eventBus.emit('toast:show', { message: `Không truy cập được Micro: ${err.message}`, type: 'error' });
      }
    });

    btnStart?.addEventListener('click', () => this.startTranscribe(containerEl));

    // TinyASR chỉ có một cỡ model và không dịch được
    const engineSel = containerEl.querySelector('#whisperEngine');
    const applyEngine = () => {
      const tiny = engineSel.value === 'tinyasr';
      const task = containerEl.querySelector('#whisperTask');
      containerEl.querySelector('#whisperModelGroup').style.display = tiny ? 'none' : '';
      task.querySelector('option[value="translate"]').disabled = tiny;
      if (tiny) task.value = 'transcribe';
    };
    // Chưa tự chọn thì tiếng Việt dùng TinyASR, tiếng khác dùng Whisper
    const langSel = containerEl.querySelector('#whisperLang');
    const defaultEngine = () => {
      engineSel.value = localStorage.getItem('zx_stt_choice') || (langSel.value === 'vi' ? 'tinyasr' : 'whisper');
      applyEngine();
    };
    defaultEngine();
    langSel.addEventListener('change', defaultEngine);
    engineSel.addEventListener('change', () => {
      localStorage.setItem('zx_stt_choice', engineSel.value);
      applyEngine();
    });

    containerEl.querySelector('#whisperSegSearch')?.addEventListener('input', (e) => {
      this.state.searchQuery = e.target.value;
      if (this.state.resultData) this.renderResult(this.state.resultData, containerEl.querySelector('#resultText'));
    });

    containerEl.querySelector('#btnAiSummarize')?.addEventListener('click', async () => {
      const txt = this.state.resultData?.text;
      if (!txt) {
        eventBus.emit('toast:show', { message: 'Chưa có văn bản bóc băng để tóm tắt.', type: 'warning' });
        return;
      }
      const btn = containerEl.querySelector('#btnAiSummarize');
      const mode = containerEl.querySelector('#whisperSumMode')?.value || 'meeting_minutes';
      const box = containerEl.querySelector('#whisperAiSummaryBox');
      btn.disabled = true;
      btn.textContent = 'Đang tổng hợp AI…';
      try {
        const r = await fetch('/api/speech/summarize', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: txt, mode }),
        });
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || `HTTP ${r.status}`);
        this.state.aiSummary = d.summary || '';
        this.state.resultData.ai_summary = this.state.aiSummary;
        if (box) {
          box.style.display = 'block';
          box.textContent = `✨ Kết quả AI Tổng hợp:\n\n${this.state.aiSummary}`;
        }
        eventBus.emit('toast:show', { message: 'Đã tổng hợp biên bản AI!', type: 'success' });
      } catch (err) {
        eventBus.emit('toast:show', { message: `Lỗi AI Tổng hợp: ${err.message}`, type: 'error' });
      } finally {
        btn.disabled = false;
        btn.textContent = '✨ Chạy AI Tổng hợp';
      }
    });

    containerEl.querySelector('#btnSendToVox')?.addEventListener('click', () => {
      const txt = this.state.aiSummary || this.state.resultData?.text;
      if (!txt) return eventBus.emit('toast:show', { message: 'Chưa có nội dung để chuyển sang VoxCPM.', type: 'warning' });
      sessionStorage.setItem('pm_vox_text', txt.slice(0, 2000));
      router.navigate('/VoxCPM');
    });

    containerEl.querySelector('#btnSendToGenReport')?.addEventListener('click', () => {
      const txt = this.state.aiSummary || this.state.resultData?.text;
      if (!txt) return eventBus.emit('toast:show', { message: 'Chưa có nội dung để đưa sang GenReport.', type: 'warning' });
      sessionStorage.setItem('pm_genreport_notes', txt);
      router.navigate('/genreport');
    });

    containerEl.querySelector('#btnCopyText')?.addEventListener('click', () => {
      const full = [this.state.aiSummary, this.state.resultData?.text].filter(Boolean).join('\n\n---\n\n');
      if (full) {
        navigator.clipboard.writeText(full);
        eventBus.emit('toast:show', { message: 'Đã sao chép văn bản vào bộ nhớ tạm!' });
      }
    });

    ['txt', 'srt', 'vtt', 'docx'].forEach((fmt) => {
      containerEl.querySelector(`#btnExport${fmt.charAt(0).toUpperCase() + fmt.slice(1)}`)?.addEventListener('click', () => {
        if (this.state.resultData) {
          whisperService.exportResult(fmt, this.state.resultData).catch((err) => {
            eventBus.emit('toast:show', { message: `Lỗi xuất file: ${err.message}`, type: 'error' });
          });
        } else {
          eventBus.emit('toast:show', { message: 'Chưa có kết quả bóc băng để xuất file.', type: 'warning' });
        }
      });
    });
  },

  handleFile(file, titleEl, btnEl) {
    this.state.selectedFile = file;
    const sizeMB = (file.size / (1024 * 1024)).toFixed(2);
    if (titleEl) titleEl.innerHTML = `<strong>${this.escapeHtml(file.name)}</strong> (${sizeMB} MB)`;
    const audio = document.getElementById('whisperAudio');
    if (audio) {
      if (audio.dataset.url) URL.revokeObjectURL(audio.dataset.url);
      audio.dataset.url = URL.createObjectURL(file);
      audio.src = audio.dataset.url;
      audio.style.display = 'block';
    }
    if (btnEl) btnEl.disabled = false;
  },

  async startTranscribe(containerEl) {
    if (!this.state.selectedFile || this.state.isProcessing) return;

    const btnStart = containerEl.querySelector('#btnStartTranscribe');
    const progressArea = containerEl.querySelector('#progressArea');
    const progressBar = containerEl.querySelector('#progressBar');
    const progressText = containerEl.querySelector('#progressText');
    const resultText = containerEl.querySelector('#resultText');

    this.state.isProcessing = true;
    if (btnStart) btnStart.disabled = true;
    if (progressArea) progressArea.style.display = 'block';
    if (progressBar) progressBar.style.width = '10%';
    if (progressText) progressText.textContent = 'Đang tải file lên server...';
    if (resultText) resultText.textContent = 'Đang tiến hành bóc băng âm thanh...';

    const model = containerEl.querySelector('#whisperEngine').value === 'tinyasr' ? 'tinyasr' : containerEl.querySelector('#whisperModel').value;
    const language = containerEl.querySelector('#whisperLang').value;
    const task = containerEl.querySelector('#whisperTask').value;

    try {
      const jobRes = await whisperService.transcribeAudio(this.state.selectedFile, model, language, task);
      jobTracker.trackJob({
        id: jobRes.job_id,
        module: 'whisper',
        route: '/Whisper',
        title: `${model === 'tinyasr' ? 'TinyASR' : 'Whisper'} Bóc Băng (${this.state.selectedFile.name})`,
      });
      eventBus.emit('toast:show', { message: '🚀 Tác vụ đã chạy ngầm! Bạn có thể chuyển trang thoải mái.' });
    } catch (err) {
      this.state.isProcessing = false;
      if (btnStart) btnStart.disabled = false;
      if (progressArea) progressArea.style.display = 'none';
      if (resultText) resultText.textContent = `❌ Lỗi: ${err.message}`;
    }
  },

  renderResult(result, containerEl) {
    if (!containerEl) return;
    if (!result || !result.segments) {
      containerEl.textContent = result?.text || 'Không phát hiện thấy giọng nói.';
      return;
    }

    const q = (this.state.searchQuery || '').trim().toLowerCase();
    const filtered = q ? result.segments.filter((s) => (s.text || '').toLowerCase().includes(q)) : result.segments;

    let html = `<div class="mp-meta" style="margin:0 0 1rem;display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;">`;
    html += `<div><span>Ngôn ngữ: ${(result.language || 'vi').toUpperCase()}</span> · <span>Thời lượng: ${result.duration}s</span> · <span>Model: ${result.model}</span> · <span>${filtered.length}/${result.segments.length} câu</span></div>`;
    html += `<button type="button" class="btn btn-secondary btn-sm" id="btnWhisperToChat">💬 Hỏi ZEROXAI về nội dung này →</button>`;
    html += `</div>`;

    filtered.forEach((seg) => {
      const startStr = this.formatTime(seg.start);
      const endStr = this.formatTime(seg.end);
      html += `
        <div class="segment-row" data-start="${seg.start}" style="cursor:pointer;" title="Bấm để nghe đoạn này">
          <div class="segment-time">${startStr} → ${endStr}</div>
          <div class="segment-text">${this.escapeHtml(seg.text)}</div>
        </div>
      `;
    });

    containerEl.innerHTML = html;
    containerEl.querySelectorAll('.segment-row[data-start]').forEach((row) => {
      row.addEventListener('click', () => {
        const audio = document.getElementById('whisperAudio');
        if (audio && audio.src) { audio.currentTime = parseFloat(row.dataset.start); audio.play().catch(() => {}); }
      });
    });
    containerEl.querySelector('#btnWhisperToChat')?.addEventListener('click', () => {
      workspaceStore.pendingPrompt = {
        content: `Dựa trên bản bóc băng âm thanh sau, hãy tóm tắt các quyết định quan trọng và danh sách việc cần làm:\n\n${(result.text || '').slice(0, 6000)}`,
        attachments: [],
      };
      router.navigate('/chat');
    });
  },

  formatTime(s) {
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    const ms = Math.floor((s % 1) * 10);
    return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}.${ms}`;
  },

  escapeHtml(str) {
    return String(str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  },

  unmount(containerEl) {
    this._stopRecording(true);
    if (this.state.unsubscribe) {
      this.state.unsubscribe();
      this.state.unsubscribe = null;
    }
    if (containerEl) containerEl.innerHTML = '';
  },
};
