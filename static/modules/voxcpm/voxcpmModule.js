/**
 * VoxCPM2 Voice AI Module (Upgraded)
 * + 6 Studio Voice Presets (News Anchor, Documentary, Audiobook, Podcast, Customer Care, Lecturer)
 * + Direct Browser Microphone Recording (5-15s Voice Cloning Reference)
 * + Cross-Module Handoff Receiver (pm_vox_text from Whisper, Worldview, Legal, Trading)
 * + Session Audio Take History & Character Counter
 */

import { jobTracker } from '../../services/jobTracker.js';
import { eventBus } from '../../stores/eventBus.js';
import { pageHero, panelHead, svgIcon } from '../../components/pageHero.js';

const VOICE_PRESETS = [
  { label: '🎙️ MC Tin tức', prompt: 'Giọng phát thanh viên truyền hình chuyên nghiệp, rõ chữ, nhịp điệu chuẩn xác, đĩnh đạc.' },
  { label: '🎬 Thuyết minh phim', prompt: 'Giọng trầm ấm, sâu lắng, giàu cảm xúc điện ảnh, nhịp đọc chậm rãi cuốn hút.' },
  { label: '📖 Đọc sách / Podcast', prompt: 'Giọng đọc truyền cảm, gần gũi, ấm áp, tự nhiên như đang trò chuyện tâm tình.' },
  { label: '⚡ Review / Trẻ trung', prompt: 'Giọng trẻ trung, năng lượng tích cực, linh hoạt, lôi cuốn người nghe.' },
  { label: '🤝 Trợ lý CSKH', prompt: 'Giọng nhẹ nhàng, lịch sự, ân cần, tạo cảm giác tin cậy và thân thiện.' },
  { label: '🎓 Giảng bài / Đào tạo', prompt: 'Giọng giảng viên rõ ràng, mạch lạc, nhấn nhá đúng trọng tâm kiến thức.' },
];

export const voxcpmModule = {
  id: 'voxcpm',
  name: 'VoxCPM Voice AI',
  route: '/VoxCPM',
  icon: '🔊',
  category: 'Speech AI',
  description: 'VoxCPM2 (2B) — 30 ngôn ngữ, Voice Design, Thu âm nhân bản giọng trực tiếp & 48kHz WAV.',
  status: 'active',

  _state: {
    refFile: null,
    busy: false,
    unsubscribe: null,
    history: [],
    recorder: null,
    recStream: null,
    recTimer: null,
    recSec: 0,
  },

  render(el) {
    this._stopMic();
    this._state.refFile = null;
    this._state.busy = false;
    const handoffText = sessionStorage.getItem('pm_vox_text') || '';
    if (handoffText) sessionStorage.removeItem('pm_vox_text');

    el.innerHTML = `
    ${pageHero(this, {
      title: 'Thiết kế <span class="thin">& nhân bản</span> giọng nói AI',
      sub: 'Tạo giọng nói 48kHz cho 30 ngôn ngữ. Chọn preset phòng thu, mô tả chất giọng riêng, hoặc thu âm 5–15 giây giọng thật ngay trên trình duyệt để AI nhân bản.',
      word: 'Voice',
      meta: ['VoxCPM2 · 2B', 'Thu mẫu giọng trực tiếp', 'WAV 48kHz'],
    })}

    <div class="mp-body">
      <div class="mp-grid">

        <div class="mp-panel">
          ${panelHead('01', 'Cài đặt', 'giọng nói')}

          <div class="form-group">
            <label class="form-label">Chế độ</label>
            <select class="form-select" id="vox-mode">
              <option value="design" selected>Voice Design — tạo giọng từ mô tả / Preset</option>
              <option value="cloning">Voice Cloning — nhân bản từ audio mẫu</option>
              <option value="ultimate">Ultimate Clone — kế thừa hoàn toàn nhịp & âm sắc</option>
            </select>
          </div>

          <div class="form-group" id="vox-group-prompt">
            <label class="form-label">Preset phong cách phòng thu</label>
            <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px;" id="vox-presets">
              ${VOICE_PRESETS.map((p, idx) => `<button type="button" class="btn btn-secondary btn-sm" data-preset-idx="${idx}" style="font-size:12px;">${p.label}</button>`).join('')}
            </div>
            <label class="form-label">Mô tả giọng nói chi tiết</label>
            <textarea class="form-textarea" id="vox-prompt" rows="2"
              placeholder="Ví dụ: Giọng nam trẻ, truyền cảm, nhịp nhàng, năng lượng tích cực...">${VOICE_PRESETS[2].prompt}</textarea>
          </div>

          <div class="form-group" id="vox-group-ref-text" style="display:none">
            <label class="form-label">Lời thoại trong audio tham chiếu</label>
            <textarea class="form-textarea" id="vox-ref-text" rows="2"
              placeholder="Nhập đúng lời nói trong file tham chiếu (để trống để AI tự nhận diện)..."></textarea>
          </div>

          <div class="form-group">
            <label class="form-label">Audio tham chiếu (Tải file hoặc Thu Micro 5–15s)</label>
            <input type="file" class="form-input" id="vox-ref-audio" accept=".mp3,.wav,.m4a,.flac,.ogg,.webm" />
            <div style="display:flex;gap:8px;align-items:center;margin-top:8px;">
              <button type="button" class="btn btn-secondary btn-sm" id="vox-rec-btn" style="flex:1;justify-content:center;">🎙️ Thu mẫu giọng của bạn (5–15s)</button>
              <span id="vox-rec-timer" class="mac-nav-badge" style="display:none;color:var(--rose,#e11d48);font-weight:700;">● 00s</span>
            </div>
            <div id="vox-ref-name" style="font-size:12.5px;color:var(--primary);margin-top:8px;"></div>
            <audio id="vox-ref-preview" controls style="width:100%;display:none;margin-top:6px;"></audio>
            <div class="mp-hint">${svgIcon('bulb', 15, 2)}<span><b>Mẹo:</b> đoạn 5–15 giây <em>chỉ có tiếng người nói rõ ràng</em>, không nhạc nền sẽ cho chất giọng nhân bản tự nhiên nhất.</span></div>
          </div>

          <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;">
            <div class="form-group">
              <label class="form-label">CFG Scale</label>
              <input type="number" class="form-input" id="vox-cfg" value="3.0" step="0.5" min="1.0" max="5.0" />
            </div>
            <div class="form-group">
              <label class="form-label">Chất lượng</label>
              <select class="form-select" id="vox-steps">
                <option value="10">Nhanh · 10 bước</option>
                <option value="20" selected>Cao · 20 bước</option>
                <option value="32">Rất cao · 32 bước (chậm)</option>
              </select>
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">Mô hình</label>
            <select class="form-select" id="vox-model">
              <option value="voxcpm2-2b" selected>VoxCPM2 · 2B · 48kHz</option>
              <option value="voxcpm1.5">VoxCPM1.5 · Expressive</option>
            </select>
          </div>
        </div>

        <div class="mp-panel flex">
          ${panelHead('02', 'Văn bản', 'cần đọc', `
            <span id="vox-char-count" style="font-size:12px;color:var(--text-muted);margin-right:6px;">0 ký tự</span>
            <button class="btn btn-secondary btn-sm" id="btnInsertSampleText">${svgIcon('bulb', 14, 2)} Văn bản mẫu</button>`)}

          <textarea class="form-textarea" id="vox-text" rows="7"
            placeholder="Nhập đoạn văn bản bạn muốn AI đọc (Tiếng Việt, Anh, Trung, Nhật, Hàn...)">${handoffText.replace(/</g, '&lt;')}</textarea>

          <button class="btn btn-primary btn-block btn-lg" id="vox-btn">${svgIcon('spark', 18, 2)} Tổng hợp giọng nói</button>

          <div class="mp-progress" id="vox-progress-wrap" style="display:none;">
            <div class="mp-progress-msg" id="vox-progress-msg">Đang xử lý...</div>
            <div class="progress-bar-bg"><div class="progress-bar-fill" id="vox-progress-bar" style="width:5%"></div></div>
          </div>

          <div>
            <div class="mp-label">Kết quả âm thanh &amp; Lịch sử phiên</div>
            <div class="mp-output" id="vox-output">
              <div class="mp-empty" style="min-height:150px;">
                <div class="mp-drop-ic">${svgIcon('voxcpm', 22)}</div>
                Chưa có âm thanh. Nhập văn bản và bấm “Tổng hợp giọng nói”.
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>`;

    this._bind(el);
    this._restoreLatestJob(el);
  },

  _stopMic() {
    if (this._state.recTimer) { clearInterval(this._state.recTimer); this._state.recTimer = null; }
    if (this._state.recorder && this._state.recorder.state !== 'inactive') {
      try { this._state.recorder.stop(); } catch { /* ignore */ }
    }
    if (this._state.recStream) {
      this._state.recStream.getTracks().forEach((t) => t.stop());
      this._state.recStream = null;
    }
    this._state.recorder = null;
  },

  _restoreLatestJob(el) {
    const latest = jobTracker.getLatestJobForModule('voxcpm');
    const progWrap = el.querySelector('#vox-progress-wrap');
    const progBar = el.querySelector('#vox-progress-bar');
    const progMsg = el.querySelector('#vox-progress-msg');
    const output = el.querySelector('#vox-output');
    const btn = el.querySelector('#vox-btn');

    if (latest?.status === 'completed' && latest.result) {
      this._pushHistory(latest.result);
      this._renderAudioResult(latest.result, output);
    } else if (latest?.status === 'queued' || latest?.status === 'processing') {
      this._state.busy = true;
      if (btn) btn.disabled = true;
      if (progWrap) progWrap.style.display = 'block';
      if (progBar) progBar.style.width = `${latest.progress || 10}%`;
      if (progMsg) progMsg.textContent = latest.message || 'Đang sinh giọng ngầm...';
    }

    if (this._state.unsubscribe) this._state.unsubscribe();
    this._state.unsubscribe = jobTracker.subscribe((job) => {
      if (job?.module !== 'voxcpm') return;
      if (job.status === 'processing' || job.status === 'queued') {
        this._state.busy = true;
        if (btn) btn.disabled = true;
        if (progWrap) progWrap.style.display = 'block';
        if (progBar) progBar.style.width = `${job.progress || 10}%`;
        if (progMsg) progMsg.textContent = job.message || 'Đang sinh giọng nói...';
      } else if (job.status === 'completed' && job.result) {
        this._state.busy = false;
        if (btn) btn.disabled = false;
        if (progWrap) progWrap.style.display = 'none';
        this._pushHistory(job.result);
        this._renderAudioResult(job.result, output);
      } else if (job.status === 'failed') {
        this._state.busy = false;
        if (btn) btn.disabled = false;
        if (progWrap) progWrap.style.display = 'none';
        if (output) output.innerHTML = `<div class="mp-error">${svgIcon('alert', 18, 2)} Lỗi: ${job.message}</div>`;
      }
    });
  },

  _pushHistory(r) {
    if (!r?.audio_url) return;
    if (!this._state.history.some((x) => x.audio_url === r.audio_url)) {
      this._state.history.unshift(r);
      this._state.history = this._state.history.slice(0, 6);
    }
  },

  _bind(el) {
    const txtEl = el.querySelector('#vox-text');
    const countEl = el.querySelector('#vox-char-count');
    const updateCount = () => {
      const len = (txtEl?.value || '').trim().length;
      const chunks = Math.max(1, Math.ceil(len / 220));
      if (countEl) countEl.textContent = `${len} ký tự${len > 220 ? ` (~${chunks} đoạn ghép tự động)` : ''}`;
    };
    txtEl?.addEventListener('input', updateCount);
    updateCount();

    el.querySelectorAll('[data-preset-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = VOICE_PRESETS[Number(btn.dataset.presetIdx)];
        if (p) {
          el.querySelector('#vox-prompt').value = p.prompt;
          eventBus.emit('toast:show', { message: `Đã chọn preset: ${p.label}` });
        }
      });
    });

    el.querySelector('#btnInsertSampleText')?.addEventListener('click', () => {
      txtEl.value = 'Chào mừng bạn đến với trạm công cụ trí tuệ nhân tạo mở ZEROXAI. Mọi mô hình âm thanh, hình ảnh và ngôn ngữ đều sẵn sàng phục vụ miễn phí một trăm phần trăm.';
      updateCount();
      eventBus.emit('toast:show', { message: 'Đã điền văn bản mẫu phòng thu!' });
    });

    el.querySelector('#vox-mode').addEventListener('change', (e) => {
      const v = e.target.value;
      el.querySelector('#vox-group-prompt').style.display = v === 'ultimate' ? 'none' : 'block';
      el.querySelector('#vox-group-ref-text').style.display = v === 'ultimate' ? 'block' : 'none';
    });

    const setRefFile = (f) => {
      this._state.refFile = f;
      el.querySelector('#vox-ref-name').textContent = `🎵 ${f.name} (${(f.size / 1048576).toFixed(2)} MB)`;
      const prev = el.querySelector('#vox-ref-preview');
      if (prev) {
        if (prev.dataset.url) URL.revokeObjectURL(prev.dataset.url);
        prev.dataset.url = URL.createObjectURL(f);
        prev.src = prev.dataset.url;
        prev.style.display = 'block';
      }
      if (el.querySelector('#vox-mode').value === 'design') {
        el.querySelector('#vox-mode').value = 'cloning';
      }
    };

    el.querySelector('#vox-ref-audio').addEventListener('change', (e) => {
      if (e.target.files[0]) setRefFile(e.target.files[0]);
    });

    // Direct Microphone Recording for Reference Voice Cloning (auto-stops at 15s)
    const recBtn = el.querySelector('#vox-rec-btn');
    const recTimer = el.querySelector('#vox-rec-timer');
    recBtn?.addEventListener('click', async () => {
      if (this._state.recorder && this._state.recorder.state === 'recording') {
        this._state.recorder.stop();
        return;
      }
      if (!navigator.mediaDevices?.getUserMedia) {
        return eventBus.emit('toast:show', { message: 'Trình duyệt không hỗ trợ thu âm Micro.', type: 'error' });
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        this._state.recStream = stream;
        const chunks = [];
        const mime = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '';
        const rec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
        this._state.recorder = rec;
        this._state.recSec = 0;
        recBtn.textContent = '⏹️ Dừng thu mẫu giọng';
        if (recTimer) { recTimer.style.display = 'inline-flex'; recTimer.textContent = '● 00s / 15s'; }
        this._state.recTimer = setInterval(() => {
          this._state.recSec += 1;
          if (recTimer) recTimer.textContent = `● ${String(this._state.recSec).padStart(2, '0')}s / 15s`;
          if (this._state.recSec >= 15 && rec.state === 'recording') rec.stop();
        }, 1000);
        rec.ondataavailable = (ev) => { if (ev.data?.size > 0) chunks.push(ev.data); };
        rec.onstop = () => {
          this._stopMic();
          recBtn.textContent = '🎙️ Thu mẫu giọng của bạn (5–15s)';
          if (recTimer) recTimer.style.display = 'none';
          const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
          const ext = (rec.mimeType || '').includes('ogg') ? 'ogg' : 'webm';
          setRefFile(new File([blob], `voice_clone_ref_${Date.now()}.${ext}`, { type: blob.type }));
          eventBus.emit('toast:show', { message: 'Đã thu mẫu giọng tham chiếu! Chế độ Voice Cloning đã bật.', type: 'success' });
        };
        rec.start();
      } catch (err) {
        eventBus.emit('toast:show', { message: `Lỗi Micro: ${err.message}`, type: 'error' });
      }
    });

    el.querySelector('#vox-btn').addEventListener('click', () => this._synthesize(el));
  },

  async _synthesize(el) {
    if (this._state.busy) return;
    const text = el.querySelector('#vox-text').value.trim();
    if (!text) {
      eventBus.emit('toast:show', { message: 'Vui lòng nhập văn bản bạn muốn AI đọc!', type: 'error' });
      el.querySelector('#vox-text').focus();
      return;
    }

    const control = el.querySelector('#vox-prompt').value.trim();
    const refText = el.querySelector('#vox-ref-text').value.trim();
    const cfg = parseFloat(el.querySelector('#vox-cfg').value) || 3.0;
    const steps = el.querySelector('#vox-steps').value;
    const mode = el.querySelector('#vox-mode').value;

    const btn = el.querySelector('#vox-btn');
    const progWrap = el.querySelector('#vox-progress-wrap');
    const progBar = el.querySelector('#vox-progress-bar');
    const progMsg = el.querySelector('#vox-progress-msg');
    const output = el.querySelector('#vox-output');

    this._state.busy = true;
    btn.disabled = true;
    progWrap.style.display = 'block';
    progBar.style.width = '5%';
    progMsg.textContent = 'Đang gửi yêu cầu tới VoxCPM2 GPU Engine...';

    try {
      const fd = new FormData();
      fd.append('text', text);
      fd.append('control', mode === 'ultimate' ? '' : control);
      fd.append('prompt_text', mode === 'ultimate' ? refText : '');
      fd.append('cfg', cfg);
      fd.append('steps', steps);
      if (this._state.refFile) fd.append('ref_audio', this._state.refFile);

      const res = await fetch('/api/voxcpm/generate', { method: 'POST', body: fd });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || `HTTP ${res.status}`);
      }
      const { job_id } = await res.json();

      jobTracker.trackJob({
        id: job_id,
        module: 'voxcpm',
        route: '/VoxCPM',
        title: `VoxCPM Giọng Nói AI ("${text.slice(0, 20)}...")`,
      });
      eventBus.emit('toast:show', { message: '🚀 Tác vụ sinh giọng đang chạy ngầm! Bạn có thể chuyển trang.' });
    } catch (err) {
      this._state.busy = false;
      btn.disabled = false;
      progWrap.style.display = 'none';
      output.innerHTML = `<div class="mp-error">${svgIcon('alert', 18, 2)} Lỗi: ${err.message}</div>`;
      eventBus.emit('toast:show', { message: `❌ ${err.message}`, type: 'error' });
    }
  },

  _renderAudioResult(r, outputEl) {
    if (!outputEl || !r) return;
    const durStr = r.duration ? `${r.duration}s` : 'Hoàn tất!';
    const older = this._state.history.filter((x) => x.audio_url !== r.audio_url);
    outputEl.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:12px;">
        <div class="mp-meta" style="margin:0;"><span>Bản mới nhất</span><span>${durStr}</span><span>${r.sample_rate || 48000}Hz</span></div>
        <a href="${r.audio_url}" download="voxcpm_output.wav" class="btn btn-primary btn-sm">${svgIcon('download', 14, 2)} Tải WAV 48kHz</a>
      </div>
      <audio controls autoplay src="${r.audio_url}" style="width:100%;outline:none;"></audio>
      ${older.length ? `
        <div style="margin-top:14px;padding-top:10px;border-top:1px solid var(--border-primary);">
          <div style="font-size:12px;color:var(--text-muted);margin-bottom:8px;">Các bản thu trước trong phiên (${older.length}):</div>
          ${older.map((item, i) => `
            <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px;">
              <span style="font-size:12px;color:var(--text-secondary);min-width:54px;">#${i + 2} (${item.duration || '?'}s)</span>
              <audio controls src="${item.audio_url}" style="flex:1;height:32px;"></audio>
              <a href="${item.audio_url}" download="voxcpm_take_${i + 2}.wav" class="btn btn-secondary btn-sm">Tải</a>
            </div>`).join('')}
        </div>` : ''}`;
  },

  unmount(el) {
    this._stopMic();
    if (this._state.unsubscribe) {
      this._state.unsubscribe();
      this._state.unsubscribe = null;
    }
    if (el) el.innerHTML = '';
  },
};
