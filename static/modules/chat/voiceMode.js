/* ============================================================
   ZEROXAI — Trợ lý giọng nói trong chat
   Bấm mic: nói → tự dừng khi im lặng → Whisper (local) chép lời → ZEROXAI trả lời
   → VoxCPM (local) đọc câu trả lời. Chế độ rảnh tay: lặp nghe–đáp liên tục tới khi tắt.
   Mọi thứ chạy trên máy chủ ZEROXAI; "Giọng máy" dùng giọng đọc có sẵn của trình duyệt (nhanh hơn, không cần GPU).
   ============================================================ */

const POLL_MS = 700;
const SILENCE_MS = 1300;   // im lặng bấy lâu sau khi đã nói → coi như nói xong
const NO_SPEECH_MS = 8000; // không nghe thấy gì → bỏ lượt (rảnh tay thì nghe lại)
const MAX_TURN_MS = 45000;
// Whisper hay "nghe" ra mấy câu này từ tiếng ồn/khoảng lặng
const HALLUCINATION = /^(?:hãy )?(?:subscribe|đăng ký|cảm ơn (?:các bạn|bạn) đã (?:theo dõi|xem|lắng nghe))|^(?:\W|\s)*$|^(?:ừm?|à|ờ|hmm+)\W*$/i;
const TTS_KEY = 'zx_voice_tts';
export const STT_KEY = 'zx_voice_stt_choice';

export const VOICE_LABELS = {
  idle: '',
  listening: '🎙️ Đang nghe… (nói xong ngừng một nhịp)',
  transcribing: '✍️ Đang chép lời…',
  thinking: '🧠 ZEROXAI đang trả lời…',
  speaking: '🔊 Đang đọc câu trả lời…',
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export class VoiceMode {
  constructor({ send, onState }) {
    this.send = send;           // async (text) => nội dung trả lời (Markdown) | null
    this.onState = onState || (() => {});
    this.state = 'idle';
    this.handsFree = false;
    this.tts = localStorage.getItem(TTS_KEY) || 'voxcpm'; // voxcpm | browser | off
    this.stt = localStorage.getItem(STT_KEY) || 'tinyasr'; // tinyasr | whisper
    this._stream = null;
    this._rec = null;
    this._audio = null;
    this._jobs = new Set();
    this._run = 0;              // đổi số = huỷ mọi bước đang chờ của lượt cũ
  }

  static supported() {
    return !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
  }

  setTts(v) {
    this.tts = v;
    localStorage.setItem(TTS_KEY, v);
  }

  setStt(v) {
    this.stt = v;
    localStorage.setItem(STT_KEY, v);
  }

  _set(state, extra = '') {
    this.state = state;
    this.onState(state, extra);
  }

  _error(msg) {
    this.onState(this.state, msg, true);
  }

  get busy() { return this.state !== 'idle'; }

  /** Bấm mic: đang nghe → dừng & gửi; đang đọc → ngắt lời rồi nghe; đang rảnh → nghe một lượt. */
  async toggleMic() {
    if (this.state === 'listening') { this._rec?.stop(); return; }
    if (this.state === 'speaking') {
      this._stopAudio(); // ngắt lời: rảnh tay thì vòng lặp tự nghe tiếp
      if (this.handsFree) return;
    } else if (this.state !== 'idle' || this.handsFree) return;
    const run = ++this._run;
    await this._turn(run);
    if (run === this._run) this._finish();
  }

  async toggleHandsFree() {
    if (this.handsFree) { this.stop(); return; }
    this.handsFree = true;
    this.onState(this.state);
    const run = ++this._run;
    this._stopAudio();
    while (this.handsFree && run === this._run) {
      const ok = await this._turn(run);
      if (ok === 'error') break;
    }
    if (run === this._run) {
      this.handsFree = false;
      this._finish();
    }
  }

  stop() {
    this._run++;
    this.handsFree = false;
    try { this._rec?.state === 'recording' && this._rec.stop(); } catch { /* đã dừng */ }
    this._stopAudio();
    this._jobs.forEach((id) => fetch(`/api/job/${encodeURIComponent(id)}/cancel`, { method: 'POST' }).catch(() => {}));
    this._jobs.clear();
    this._finish();
  }

  _finish() {
    if (this._stream) { this._stream.getTracks().forEach((t) => t.stop()); this._stream = null; }
    this._set('idle');
  }

  _stopAudio() {
    if (this._audio) { try { this._audio.pause(); } catch { /* ignore */ } this._audio = null; }
    try { window.speechSynthesis?.cancel(); } catch { /* ignore */ }
  }

  /** Một lượt nghe → chép → trả lời → đọc. Trả 'error' khi phải dừng hẳn (mất quyền mic...). */
  async _turn(run) {
    let blob;
    try {
      blob = await this._listen(run);
    } catch (err) {
      this._error(err?.name === 'NotAllowedError' ? 'Trình duyệt chưa cho phép dùng micro — bấm biểu tượng ổ khoá trên thanh địa chỉ để cho phép.' : `Không mở được micro: ${err?.message || err}`);
      return 'error';
    }
    if (!blob || run !== this._run) return 'skip';
    this._set('transcribing');
    let text = '';
    try {
      text = await this._transcribe(blob, run);
    } catch (err) {
      this._error(`Lỗi chép lời: ${err.message}`);
      await sleep(1500);
      return 'skip';
    }
    if (run !== this._run) return 'skip';
    text = (text || '').trim();
    if (text.length < 2 || HALLUCINATION.test(text)) return 'skip';
    this._set('thinking', text);
    const reply = await this.send(text);
    if (run !== this._run || !reply) return 'skip';
    if (this.tts !== 'off') {
      this._set('speaking');
      try { await this._speak(reply, run); } catch { /* đọc lỗi thì thôi, câu trả lời đã hiện trên màn hình */ }
    }
    return 'ok';
  }

  async _listen(run) {
    if (!this._stream) {
      this._stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    }
    this._set('listening');
    const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4'].find((m) => MediaRecorder.isTypeSupported?.(m)) || '';
    const rec = new MediaRecorder(this._stream, mime ? { mimeType: mime } : undefined);
    this._rec = rec;
    const chunks = [];
    rec.ondataavailable = (e) => { if (e.data?.size) chunks.push(e.data); };

    // Dò tiếng nói bằng độ lớn âm thanh: mốc ồn nền đo trong 300 ms đầu
    const AC = window.AudioContext || window.webkitAudioContext;
    const ac = AC ? new AC() : null;
    let analyser = null;
    if (ac) {
      analyser = ac.createAnalyser();
      analyser.fftSize = 1024;
      ac.createMediaStreamSource(this._stream).connect(analyser);
    }
    const buf = new Float32Array(1024);
    const t0 = performance.now();
    let noise = 0.008, spoke = false, lastLoud = t0;

    const done = new Promise((resolve) => { rec.onstop = resolve; });
    rec.start(250);
    const timer = setInterval(() => {
      if (run !== this._run) { clearInterval(timer); try { rec.stop(); } catch { /* ignore */ } return; }
      const now = performance.now();
      if (analyser) {
        analyser.getFloatTimeDomainData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
        const rms = Math.sqrt(sum / buf.length);
        if (now - t0 < 300) noise = Math.max(noise, rms);
        else if (rms > Math.max(0.02, noise * 2.5)) { spoke = true; lastLoud = now; }
      } else {
        spoke = true;
      }
      if ((spoke && now - lastLoud > SILENCE_MS) || (!spoke && now - t0 > NO_SPEECH_MS) || now - t0 > MAX_TURN_MS) {
        clearInterval(timer);
        try { rec.stop(); } catch { /* ignore */ }
      }
    }, 100);
    await done;
    clearInterval(timer);
    ac?.close().catch(() => {});
    this._rec = null;
    if (!this.handsFree && this._stream) { this._stream.getTracks().forEach((t) => t.stop()); this._stream = null; }
    if (!spoke || run !== this._run) return null;
    return new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
  }

  async _job(id, run, timeoutMs = 180000) {
    this._jobs.add(id);
    const t0 = Date.now();
    try {
      while (run === this._run) {
        const r = await fetch(`/api/job/${encodeURIComponent(id)}`);
        const j = await r.json().catch(() => ({}));
        if (j.status === 'completed') return j.result || {};
        if (['failed', 'cancelled'].includes(j.status) || !r.ok) throw new Error(j.message || j.error || 'tác vụ lỗi');
        if (Date.now() - t0 > timeoutMs) throw new Error('quá lâu');
        await sleep(POLL_MS);
      }
      return null;
    } finally {
      this._jobs.delete(id);
    }
  }

  async _transcribe(blob, run) {
    const fd = new FormData();
    fd.append('audio', blob, blob.type.includes('mp4') ? 'voice.m4a' : blob.type.includes('ogg') ? 'voice.ogg' : 'voice.webm');
    fd.append('engine', this.stt);
    const r = await fetch('/api/voice/listen', { method: 'POST', body: fd });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || `HTTP ${r.status}`);
    const res = await this._job(d.job_id, run, 120000);
    return res?.text || '';
  }

  async _startTts(text, part) {
    const r = await fetch('/api/voice/speak', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, part }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || `HTTP ${r.status}`);
    return d;
  }

  async _speak(md, run) {
    if (this.tts === 'browser') return this._speakBrowser(md, run);
    let first;
    try {
      first = await this._startTts(md, 0);
    } catch (err) {
      if (/Không có nội dung/.test(err.message)) return null;
      return this._speakBrowser(md, run);
    }
    // Phần sau xếp hàng GPU ngay, đọc xong phần đầu là có tiếp
    const second = first.parts > 1 ? this._startTts(md, 1).catch(() => null) : null;
    const ids = [first.job_id];
    try {
      const r1 = await this._job(first.job_id, run);
      if (!r1 || run !== this._run) return null;
      const s = second ? await second : null;
      if (s) ids.push(s.job_id);
      const p2 = s ? this._job(s.job_id, run).catch(() => null) : null;
      await this._play(r1.audio_url, run);
      const r2 = p2 ? await p2 : null;
      if (r2 && run === this._run) await this._play(r2.audio_url, run);
    } catch {
      if (run === this._run) return this._speakBrowser(first.text, run);
    }
    return null;
  }

  _play(url, run) {
    return new Promise((resolve) => {
      if (!url || run !== this._run) { resolve(); return; }
      const a = new Audio(url);
      this._audio = a;
      const end = () => { if (this._audio === a) this._audio = null; resolve(); };
      a.onended = end;
      a.onerror = end;
      a.onpause = () => { if (!a.ended) end(); };
      a.play().catch(end);
    });
  }

  async _speakBrowser(md, run) {
    const synth = window.speechSynthesis;
    if (!synth) return null;
    // Làm gọn chữ giống máy chủ (bản rút gọn phía trình duyệt)
    const text = String(md || '').split(/\n\s*\**Nguồn/)[0]
      .replace(/```[\s\S]*?```/g, ' ').replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/https?:\/\/\S+/g, '')
      .replace(/\[\d{1,3}\]/g, '').replace(/[*_`#|>]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 600);
    if (!text) return null;
    return new Promise((resolve) => {
      if (run !== this._run) { resolve(); return; }
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'vi-VN';
      const vi = synth.getVoices().find((v) => /^vi/i.test(v.lang));
      if (vi) u.voice = vi;
      u.onend = resolve;
      u.onerror = resolve;
      synth.cancel();
      synth.speak(u);
    });
  }
}
