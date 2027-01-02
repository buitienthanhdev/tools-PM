using System.Diagnostics;
using System.IO.Pipes;
using System.Text.Json.Nodes;

namespace Zeroxai.ScreenTranslator;

static class Program
{
    const string MutexName = @"Local\ZEROXAI-ScreenTranslator", PipeName = "ZEROXAI-ScreenTranslator";

    [STAThread]
    static int Main(string[] args)
    {
        // Cần văn hoá thật để ô chữ đổi bàn phím theo ngôn ngữ (chế độ invariant làm nó ném lỗi), nhưng số luôn viết dạng 10.5
        System.Globalization.CultureInfo.DefaultThreadCurrentCulture = System.Globalization.CultureInfo.CurrentCulture = System.Globalization.CultureInfo.InvariantCulture;
        ApplicationConfiguration.Initialize();
        // Lỗi bất ngờ: ghi nhật ký, không bật hộp thoại .NET giữa màn hình người dùng
        Application.SetUnhandledExceptionMode(UnhandledExceptionMode.CatchException);
        Application.ThreadException += (_, e) => Log(e.Exception);
        AppDomain.CurrentDomain.UnhandledException += (_, e) => Log(e.ExceptionObject as Exception);
        bool select = args.Any(a => a == "--select" || a.Contains("select", StringComparison.OrdinalIgnoreCase) && a.StartsWith("zeroxai-st:"));
        var rectArg = args.SkipWhile(a => a != "--rect").Skip(1).FirstOrDefault(); // kiểm thử: dịch thẳng vùng l,t,r,b
        bool multi = Environment.GetEnvironmentVariable("ZX_ST_MULTI") == "1";
        Mutex mutex = null;
        if (!multi)
        {
            mutex = new Mutex(true, MutexName, out bool first);
            if (!first)
            {   // Đã có bản đang chạy: nhờ bản đó mở chọn vùng (bấm nút trên web / chạy lại exe không bị "không phản hồi")
                try
                {
                    using var c = new NamedPipeClientStream(".", PipeName, PipeDirection.Out);
                    c.Connect(1500);
                    using var w = new StreamWriter(c);
                    w.Write(select ? "select" : "show");
                }
                catch { }
                return 0;
            }
        }
        Protocol.Register();
        var app = new App();
        if (!multi) StartPipe(app);
        if (select) app.Later(app.StartSelect, 400);
        if (rectArg != null)
        {
            var v = rectArg.Split(',').Select(int.Parse).ToArray();
            app.Later(() => app.TranslateRect(Rectangle.FromLTRB(v[0], v[1], v[2], v[3])), 600);
        }
        Application.Run(app.Fab);
        GC.KeepAlive(mutex);
        return 0;
    }

    static void Log(Exception e)
    {
        try
        {
            var dir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "ZEROXAI");
            File.AppendAllText(Path.Combine(dir, "screen_translator_desktop.log"), $"{DateTime.Now:s} {e}\n");
        }
        catch { }
    }

    static void StartPipe(App app)
    {
        var t = new Thread(() =>
        {
            while (true)
            {
                try
                {
                    using var s = new NamedPipeServerStream(PipeName, PipeDirection.In, 1);
                    s.WaitForConnection();
                    var msg = new StreamReader(s).ReadToEnd();
                    app.Later(msg == "select" ? app.StartSelect : app.ShowFab);
                }
                catch { Thread.Sleep(500); }
            }
        }) { IsBackground = true };
        t.Start();
    }
}

/// <summary>Điều phối: nút nổi → chọn vùng → gửi ZEROXAI → ảnh dịch phủ tại chỗ (hoặc thẻ chữ) → tự đóng khi mất ngữ cảnh.</summary>
class App
{
    public readonly FabForm Fab;
    readonly AppState state = AppState.Load();
    readonly Task<Api> api = Task.Run(() => new Api());
    readonly System.Windows.Forms.Timer watch = new() { Interval = 400 };
    SelectForm sel;
    CardForm card;
    bool side;         // card hiện là box văn bản đi kèm ảnh dịch (không tự đóng khi mất focus)
    Item sideItem;     // nút "Văn bản" trên thanh công cụ
    Point overlayAt;
    bool menuOpen;     // đang mở menu ngôn ngữ: không đẩy cửa sổ khác lên che menu
    OverlayForm overlay;
    Floating bar;
    CancellationTokenSource job;
    int seq;
    bool busy, pinned;
    Rectangle rect;
    byte[] png;
    JsonNode result;
    Native.Ctx ctx;
    int covered;
    DateTime started;
    string stage;

    public App()
    {
        Fab = new FabForm(state.Fab is { } f ? new Point(f[0], f[1]) : null);
        Fab.Activated2 += StartSelect;
        Fab.Moved += () => { state.Fab = new[] { Fab.CirclePos.X, Fab.CirclePos.Y }; state.Save(); };
        BuildMenu();
        Fab.HandleCreated += (_, _) =>
        {
            Native.RegisterHotKey(Fab.Handle, 1, 0x1 | 0x2 | 0x4000, (uint)Keys.T); // Ctrl+Alt+T
            Native.RegisterHotKey(Fab.Handle, 2, 0x1 | 0x2 | 0x4000, (uint)Keys.C); // Ctrl+Alt+C
        };
        Fab.Hotkey = id => { if (id == 2) TranslateClipboard(); else StartSelect(); };
        watch.Tick += (_, _) => Watch();
    }

    public void Later(Action a, int ms = 0)
    {
        if (ms <= 0) { if (Fab.IsHandleCreated) Fab.BeginInvoke(a); else Fab.HandleCreated += (_, _) => Fab.BeginInvoke(a); return; }
        var t = new System.Windows.Forms.Timer { Interval = ms };
        t.Tick += (_, _) => { t.Dispose(); a(); };
        if (Fab.IsHandleCreated) Fab.BeginInvoke(t.Start); else Fab.HandleCreated += (_, _) => Fab.BeginInvoke(t.Start);
    }

    public void ShowFab() { Fab.Show(); Fab.TopMost = true; }

    void BuildMenu()
    {
        var m = MenuLook.Menu();
        m.Items.Add(new ToolStripMenuItem("Dịch vùng màn hình", null, (_, _) => StartSelect()) { ShortcutKeyDisplayString = "Ctrl+Alt+T", Font = Theme.F(9.5f, FontStyle.Bold) });
        m.Items.Add(new ToolStripMenuItem("Dịch chữ đã sao chép", null, (_, _) => TranslateClipboard()) { ShortcutKeyDisplayString = "Ctrl+Alt+C" });
        var langs = new ToolStripMenuItem("Dịch sang");
        m.Items.Add(langs);
        m.Opening += (_, _) =>
        {
            langs.DropDownItems.Clear();
            MenuLook.Langs(state.Target, t => { state.Target = t; state.Save(); }, langs.DropDownItems);
            langs.Text = $"Dịch sang: {Api.Langs.GetValueOrDefault(state.Target, state.Target)}";
        };
        if (langs.DropDown is ToolStripDropDownMenu dd) dd.Renderer = new MenuLook();
        m.Items.Add("Mở trang Screen Translator…", null, async (_, _) => Open((await api).Base + "/screen-translator"));
        var sign = m.Items.Add("Đăng nhập…", null, async (_, _) =>
        {
            var a = await api;
            if (a.SignedIn) a.SignOut(); else LoginForm.Ask(a);
        });
        m.Opening += (_, _) => sign.Text = api.IsCompletedSuccessfully && api.Result.SignedIn ? "Đăng xuất" : "Đăng nhập…";
        m.Items.Add(new ToolStripSeparator());
        m.Items.Add("Thoát", null, (_, _) => Application.Exit());
        Fab.RightMenu = m;
    }

    static void Open(string url) { try { Process.Start(new ProcessStartInfo(url) { UseShellExecute = true }); } catch { } }

    // ── Chọn vùng ─────────────────────────────────────────────
    public async void StartSelect()
    {
        if (sel != null) return;
        CancelJob();   // đang dịch vùng trước → huỷ để chọn ngay
        CloseCard(); CloseOverlay();
        _ = api.ContinueWith(t => { if (t.IsCompletedSuccessfully) t.Result.Warm(); });
        Fab.Hide();
        await Task.Delay(120);
        var vs = SystemInformation.VirtualScreen;
        var shot = new Bitmap(vs.Width, vs.Height);
        using (var g = Graphics.FromImage(shot)) g.CopyFromScreen(vs.Location, Point.Empty, vs.Size);
        Fab.Show();
        sel = new SelectForm(shot, vs);
        sel.Picked += Translate;
        sel.FormClosed += (_, _) => { sel = null; shot.Dispose(); };
        sel.Show();
    }

    /// <summary>Kiểm thử: chụp thẳng vùng cho trước rồi dịch (giống sau khi kéo chọn).</summary>
    public void TranslateRect(Rectangle r)
    {
        using var b = new Bitmap(r.Width, r.Height);
        using (var g = Graphics.FromImage(b)) g.CopyFromScreen(r.Location, Point.Empty, r.Size);
        Translate(r, Fmt.Png(b));
    }

    // ── Dịch ──────────────────────────────────────────────────
    async void Translate(Rectangle r, byte[] image)
    {
        CancelJob();
        rect = r; png = image; result = null;
        // Ngữ cảnh = cửa sổ nằm dưới vùng chọn: đổi tab/ứng dụng, thu nhỏ, bị che → bản dịch không còn khớp → tự đóng
        ctx = Native.WindowAt(r.X + r.Width / 2, r.Y + r.Height / 2);
        int my = ++seq;
        busy = true;
        started = DateTime.Now;
        stage = "CREATED";
        job = new CancellationTokenSource();
        ShowLoading();
        var tick = new System.Windows.Forms.Timer { Interval = 1000 };
        tick.Tick += (_, _) => { if (my != seq || !busy) { tick.Dispose(); return; } UpdateElapsed(); };
        tick.Start();
        try
        {
            var a = await api;
            var res = await a.Translate(png, state.Target, s => { if (my == seq && s != stage) { stage = s; ShowLoading(); } }, job.Token);
            if (my != seq) return;
            busy = false;
            result = res;
            // chữ Ả Rập, Hindi, Lào, Khmer: máy chủ không vẽ được vào ảnh → hiện khung chữ
            bool textOnly = Fmt.TranslatedPng(res) == null && Fmt.Paras(res).Any(p => !string.IsNullOrEmpty(Fmt.S(p["translatedText"])));
            if (state.Mode == "overlay" && !textOnly) { CloseCard(); ShowOverlay(false, null); }
            else ShowResult(false);
        }
        catch (OperationCanceledException) { }
        catch (Exception e)
        {
            if (my != seq) return;
            busy = false;
            var code = (e as ApiError)?.Code;
            if (code == "login_required")
            {   // đăng nhập xong thì dịch tiếp đúng vùng vừa chọn
                CloseCard();
                if (LoginForm.Ask(await api)) { if (my == seq) Translate(r, image); return; }
                if (my != seq) return;
                ShowError("Cần đăng nhập tài khoản admin ZEROXAI để dịch.", code);
                return;
            }
            ShowError(e.Message, code);
        }
    }

    async void TranslateClipboard()
    {
        string text;
        try { text = (Clipboard.GetText() ?? "").Trim(); } catch { text = ""; }
        if (string.IsNullOrEmpty(text)) return;
        CancelJob();
        CloseOverlay();
        var vs = Screen.PrimaryScreen?.WorkingArea ?? SystemInformation.VirtualScreen;
        rect = new Rectangle(vs.Left + vs.Width / 2 - 120, vs.Top + vs.Height / 2 - 60, 240, 120);
        png = null; result = null;
        int my = ++seq;
        busy = true;
        started = DateTime.Now;
        stage = "TRANSLATING";
        job = new CancellationTokenSource();
        ShowLoading();
        try
        {
            var a = await api;
            var res = await a.TranslateText(text.Length > 9500 ? text[..9500] : text, state.Target, job.Token);
            if (my != seq) return;
            busy = false;
            result = res;
            ShowResult(false);
        }
        catch (OperationCanceledException) { }
        catch (Exception e)
        {
            if (my != seq) return;
            busy = false;
            ShowError(e.Message, (e as ApiError)?.Code);
        }
    }

    void CancelJob()
    {
        job?.Cancel();
        seq++;
        busy = false;
    }

    void SetTarget(string t)
    {
        state.Target = t; state.Save();
        if (png != null) Translate(rect, png); // dịch lại đúng ảnh vùng cũ sang ngôn ngữ mới
    }

    // ── Thẻ chữ ───────────────────────────────────────────────
    CardForm Card()
    {
        if (card != null && !card.IsDisposed && !side) return card;
        CloseCard(); // có thể đang là box văn bản đi kèm ảnh dịch
        card = new CardForm(rect);
        card.KeyDown += (_, e) => { if (e.KeyCode == Keys.Escape) CloseCard(); };
        card.Deactivate += (_, _) => Later(() => { if (card != null && !side && !pinned && !busy && !card.ContainsFocus && Form.ActiveForm == null) CloseCard(); }, 150);
        var me = card;
        card.FormClosed += (_, _) => { if (card == me) card = null; };
        card.Show();
        card.Activate();
        return card;
    }

    void CloseCard() { var c = card; card = null; side = false; c?.Close(); }

    /// <summary>Box văn bản bên phải ảnh dịch: bản dịch trình bày như trên Word (phông, cỡ, đậm/nghiêng, canh lề).</summary>
    void ShowSide(bool original)
    {
        if (card == null || card.IsDisposed || !side)
        {
            CloseCard();
            // đặt cạnh cả ảnh dịch lẫn thanh công cụ (thanh có thể rộng hơn vùng chọn) để không chồng lên nhau
            var r = overlay != null ? new Rectangle(overlay.Location, rect.Size) : rect;
            if (bar != null && !bar.IsDisposed) r = Rectangle.Union(r, bar.Bounds);
            card = new CardForm(r, side: true) { QuietShow = true }; // không giành focus của thanh công cụ
            side = true;
            var me = card;
            card.KeyDown += (_, e) => { if (e.KeyCode == Keys.Escape) CloseOverlay(); };
            card.FormClosed += (_, _) => { if (card == me) { card = null; side = false; } };
            card.Show();
        }
        FillResult(card, original, true);
    }

    void HideSide()
    {
        state.Side = false; state.Save();
        CloseCard();
        if (sideItem != null) { sideItem.On = false; (bar?.Controls[0] as Chips)?.DoLayout(); }
    }

    void Header(CardForm c, string left)
    {
        c.Head.Items.Clear();
        c.Head.Add(left, K.Label);
        Item pill = null;
        pill = c.Head.Add($"{Api.Langs.GetValueOrDefault(state.Target, state.Target)}  ▾", K.Pill, () => LangMenu(c.Head, pill));
        c.Head.Add("✕", K.Ghost, () => { CancelJob(); CloseCard(); }, right: true);
        c.Head.Add(pinned ? "Đã ghim" : "Ghim", pinned ? K.Seg : K.Ghost, () => { pinned = !pinned; if (result != null) ShowResult(false); }, on: pinned, right: true);
    }

    void LangMenu(Chips owner, Item at)
    {
        var m = MenuLook.Menu();
        MenuLook.Langs(state.Target, t => { CloseOverlay(); SetTarget(t); }, m.Items);
        m.Opened += (_, _) => menuOpen = true;
        m.Closed += (_, _) => menuOpen = false;
        m.Show(owner.ScreenBelow(at));
    }

    void ShowLoading()
    {
        var c = Card();
        Header(c, "Đang dịch →");
        c.Foot.Items.Clear();
        c.Foot.Add("Huỷ", K.Ghost, () => { CancelJob(); CloseCard(); });
        c.Foot.Add(Elapsed(), K.Label, right: true);
        c.Relayout();
        c.Body.Clear();
        c.Write(Api.Stages.GetValueOrDefault(stage, "Đang xử lý…") + "\n\n", Theme.Ink, 12f, FontStyle.Bold);
        var host = api.IsCompletedSuccessfully ? new Uri(api.Result.Base).Host : "ZEROXAI";
        c.Write($"Đọc chữ trên ZEROXAI ({host}); phần chữ có thể gửi tới dịch vụ dịch ngoài.", Theme.Muted, 9f);
    }

    string Elapsed() => $"{(DateTime.Now - started).TotalSeconds:0} giây";

    void UpdateElapsed()
    {
        if (card == null || card.Foot.Items.Count < 2) return;
        card.Foot.Items[^1].Text = Elapsed();
        card.Foot.DoLayout();
    }

    void ShowError(string msg, string code)
    {
        var c = Card();
        Header(c, "Không dịch được");
        c.Foot.Items.Clear();
        c.Foot.Add("Thử lại", K.Primary, () => Translate(rect, png));
        c.Foot.Add("Đóng", K.Ghost, CloseCard);
        c.Relayout();
        c.Body.Clear();
        c.Write(msg, Theme.Err, 10.5f);
        if (code is "model_unavailable" or "not_local")
            c.Write("\n\nMở ZEROXAI → Screen Translator → Cài đặt để kiểm tra model dịch cục bộ.", Theme.Muted, 9f);
        StartWatch();
    }

    void ShowResult(bool original) => FillResult(Card(), original, false);

    void FillResult(CardForm c, bool original, bool asSide)
    {
        var src = Fmt.S(result?["sourceLanguage"]);
        var srcName = src != null ? Api.Langs.GetValueOrDefault(src, src) : "Tự nhận diện";
        var paras = Fmt.Paras(result).ToList();
        bool hasTr = paras.Any(p => !string.IsNullOrEmpty(Fmt.S(p["translatedText"])));
        if (asSide)
        {   // ngôn ngữ/ghim/đóng đã có trên thanh công cụ: box chỉ hiển thị + chép
            c.Head.Items.Clear();
            c.Head.Add(original ? $"Văn bản gốc · {srcName}" : $"Bản dịch · {srcName} → {Api.Langs.GetValueOrDefault(state.Target, state.Target)}", K.Label);
            c.Head.Add("✕", K.Ghost, HideSide, right: true);
        }
        else Header(c, srcName + "  →");
        c.Foot.Items.Clear();
        c.Foot.Add("Chép bản dịch", K.Primary, () => Copy(false, c.Foot), disabled: !hasTr);
        c.Foot.Add("Chép gốc", K.Ghost, () => Copy(true, c.Foot), disabled: paras.Count == 0);
        c.Foot.Add(original ? "Xem bản dịch" : "Xem gốc", K.Ghost, () => FillResult(c, !original, asSide), disabled: paras.Count == 0);
        if (!asSide)
        {
            c.Foot.Add("Dịch lại", K.Ghost, () => { if (png != null) Translate(rect, png); else TranslateClipboard(); });
            c.Foot.Add("Tại chỗ", K.Ghost, () => { state.Mode = "overlay"; state.Save(); CloseCard(); ShowOverlay(false, null); }, disabled: png == null);
        }
        var qrNode = (result?["qrCodes"] as JsonArray)?.FirstOrDefault(q => !string.IsNullOrEmpty(Fmt.S(q?["safe_url"])));
        if (qrNode != null)
        {
            var qrUrl = Fmt.S(qrNode["safe_url"]);
            var qrDom = Fmt.S(qrNode["domain"]) ?? "link QR";
            c.Foot.Add($"QR: {qrDom} ↗", K.Seg, () => Open(qrUrl));
        }
        c.Relayout();
        c.Body.Clear();
        if (paras.Count == 0) c.Write("Không tìm thấy chữ trong vùng đã chọn. Thử kéo rộng hơn hoặc phóng to chữ.", Theme.Muted, 9.5f);
        foreach (var p in paras)
        {
            var st = p["style"];
            float pt = Math.Clamp((float)Math.Round(Fmt.Size(p) * 0.75), 9, 18);
            var fam = (Fmt.FontName(p) is { } fn && Fmt.Installed(fn) ? fn : null) ?? (Fmt.S(st?["font"]) is { } fk && Fmt.Family.TryGetValue(fk, out var ff) ? ff : null);
            var align = Fmt.S(st?["align"]) switch { "center" => HorizontalAlignment.Center, "right" => HorizontalAlignment.Right, _ => HorizontalAlignment.Left };
            int indent = (int)(Fmt.D(st?["indent"]) / 2 * c.S);
            bool rtl = Fmt.IsRtl(Fmt.PlainText(p, original));
            if (rtl && align == HorizontalAlignment.Left) align = HorizontalAlignment.Right;
            foreach (var (text, on) in Fmt.Runs(p, original))
            {
                var fs = FontStyle.Regular;
                if (Fmt.B(st?["bold"]) || on.Contains('b')) fs |= FontStyle.Bold;
                if (Fmt.B(st?["italic"]) || on.Contains('i')) fs |= FontStyle.Italic;
                if (Fmt.B(st?["underline"]) || on.Contains('u')) fs |= FontStyle.Underline;
                c.Write(text, Theme.Ink, pt, fs, fam, align, indent, rtl);
            }
            c.Write("\n", Theme.Ink, pt, align: align, indent: indent, rtl: rtl);
            c.Write("\n", Theme.Ink, 5f); // khoảng cách nhỏ giữa các đoạn
        }
        if (paras.Count > 0 && result?["warnings"] is JsonArray w && w.Count > 0)
            c.Write("\n" + string.Join("\n", w.Select(Fmt.S)), Theme.Warn, 9f);
        c.Body.SelectionStart = 0;
        c.Body.ScrollToCaret();
        if (!asSide) StartWatch();
    }

    void Copy(bool original, Chips flashIn)
    {
        try { Clip.Set(Fmt.Text(result, original), Fmt.Html(result, original), original ? png : Fmt.TranslatedPng(result)); }
        catch { try { Clipboard.SetText(Fmt.Text(result, original)); } catch { } }
        var ok = flashIn.Add("✓ Đã chép", K.Ok, right: true);
        flashIn.DoLayout();
        Later(() => { flashIn.Items.Remove(ok); if (!flashIn.IsDisposed) flashIn.DoLayout(); }, 1600);
    }

    // ── Ảnh dịch phủ tại chỗ + thanh công cụ ─────────────────
    string NoImageNote()
    {
        var paras = Fmt.Paras(result).ToList();
        if (paras.Any(p => Fmt.S(p["status"]) == "same_language")) return $"Chữ đã ở {Api.Langs.GetValueOrDefault(state.Target, state.Target)}";
        if (paras.Count == 0) return "Không thấy chữ trong vùng này";
        return "Chưa dựng được ảnh dịch";
    }

    void ShowOverlay(bool original, double? alpha)
    {
        var tr = Fmt.TranslatedPng(result);
        bool showOrig = original || tr == null;
        string note = tr == null ? NoImageNote() : null;
        var at = overlay != null && !overlay.IsDisposed ? overlay.Location : rect.Location; // giữ chỗ nếu đã kéo dời
        TearOverlay();
        var img = Image.FromStream(new MemoryStream(showOrig ? png : tr));
        double a = alpha ?? state.OverlayAlpha;
        overlay = new OverlayForm(img, new Rectangle(at, rect.Size), a);
        overlay.KeyDown += (_, e) => { if (e.KeyCode == Keys.Escape) CloseOverlay(); };
        overlay.Show();

        float s = Native.ScaleAt(rect.X, rect.Bottom);
        var b = new Floating();
        b.Padding = new Padding(1);
        b.BackColor = Theme.Line;
        var ch = new Chips { Dock = DockStyle.Fill, S = s, Pad = 6 };
        b.Controls.Add(ch);
        ch.Add("Bản dịch", K.Seg, () => { if (showOrig && tr != null) ShowOverlay(false, overlay.Opacity); }, on: !showOrig, group: 0, disabled: tr == null);
        ch.Add("Gốc", K.Seg, () => { if (!showOrig) ShowOverlay(true, overlay.Opacity); }, on: showOrig, group: 0);
        if (note != null) ch.Add(note, K.Note);
        ch.Add("", K.Sep);
        ch.Add("Dịch sang", K.Label);
        Item pill = null;
        pill = ch.Add($"{Api.Langs.GetValueOrDefault(state.Target, state.Target)}  ▾", K.Pill, () => LangMenu(ch, pill));
        ch.Add("", K.Sep);
        ch.Add("Độ rõ", K.Label);
        var levels = new List<(Item, double)>();
        foreach (var v in new[] { 1.0, 0.75, 0.5 })
        {
            var it = ch.Add($"{v * 100:0}%", K.Seg, null, on: Math.Abs(v - a) < 0.01, group: 1);
            it.Click = () =>
            {
                overlay.Opacity = v; state.OverlayAlpha = v; state.Save();
                foreach (var (li, lv) in levels) li.On = Math.Abs(lv - v) < 0.01;
                ch.DoLayout();
            };
            levels.Add((it, v));
        }
        ch.Add("", K.Sep);
        Item copy = null;
        copy = ch.Add("⧉  Chép", K.Primary, () =>
        {
            try { Clip.Set(Fmt.Text(result, showOrig), Fmt.Html(result, showOrig), showOrig ? png : tr); copy.Text = "✓  Đã chép"; }
            catch { copy.Text = "Lỗi clipboard"; }
            ch.DoLayout();
            Later(() => { copy.Text = "⧉  Chép"; if (!ch.IsDisposed) ch.DoLayout(); }, 1500);
        });
        sideItem = ch.Add("Văn bản", K.Seg, null, on: state.Side);
        var mySide = sideItem;
        mySide.Click = () =>
        {
            if (state.Side) { HideSide(); return; }
            state.Side = true; state.Save();
            mySide.On = true; ch.DoLayout();
            ShowSide(showOrig);
        };
        ch.Add("Chụp tiếp", K.Ghost, () => { CloseOverlay(); StartSelect(); });
        var qrOv = (result?["qrCodes"] as JsonArray)?.FirstOrDefault(q => !string.IsNullOrEmpty(Fmt.S(q?["safe_url"])));
        if (qrOv != null)
        {
            var qrUrl = Fmt.S(qrOv["safe_url"]);
            var qrDom = Fmt.S(qrOv["domain"]) ?? "QR";
            ch.Add($"QR: {qrDom} ↗", K.Seg, () => Open(qrUrl));
        }
        ch.Add(pinned ? "Đã ghim" : "Ghim", pinned ? K.Seg : K.Ghost, () => { pinned = !pinned; ShowOverlay(showOrig, overlay.Opacity); }, on: pinned);
        ch.Add("✕", K.Ghost, CloseOverlay);
        b.Height = (int)(44 * s);
        b.Width = 3000;
        b.Width = ch.DoLayout() + 2;
        b.KeyDown += (_, e) => { if (e.KeyCode == Keys.Escape) CloseOverlay(); };
        bar = b;
        overlayAt = overlay.Location;
        void Place()
        {
            // box văn bản đi theo khi kéo dời ảnh dịch
            if (side && card != null && !card.IsDisposed)
                card.Location = new Point(card.Left + overlay.Left - overlayAt.X, card.Top + overlay.Top - overlayAt.Y);
            overlayAt = overlay.Location;
            var wa = Screen.FromRectangle(overlay.Bounds).Bounds;
            int gap = (int)(8 * s);
            int y = overlay.Bottom + gap + b.Height <= wa.Bottom ? overlay.Bottom + gap : Math.Max(wa.Top, overlay.Top - gap - b.Height);
            int x = Math.Clamp(overlay.Left, wa.Left, Math.Max(wa.Left, wa.Right - b.Width));
            b.Location = new Point(x, y);
        }
        Place();
        overlay.LocationChanged += (_, _) => { if (!b.IsDisposed) Place(); };
        b.Show();
        if (state.Side) ShowSide(showOrig); else if (side) CloseCard();
        b.Activate(); // Esc đóng được ngay
        StartWatch();
    }

    void CloseOverlay()
    {
        TearOverlay();
        if (side) CloseCard();
    }

    void TearOverlay()
    {
        var o = overlay; var b = bar;
        sideItem = null;
        overlay = null; bar = null;
        b?.Close();
        if (o != null) { var img = o.BackgroundImage; o.Close(); img?.Dispose(); }
    }

    // ── Tự đóng khi mất ngữ cảnh ─────────────────────────────
    void StartWatch() { covered = 0; watch.Stop(); watch.Start(); }

    void Watch()
    {
        bool showing = overlay != null || (card != null && !busy);
        if (!showing) { watch.Stop(); return; }
        if (overlay != null && !menuOpen) Native.KeepOnTop(overlay, side ? card : null, bar); // ảnh dịch dưới, box + thanh công cụ trên
        if (pinned || ctx == null) return;
        bool lost = !Native.Alive(ctx.H) || Native.Title(ctx.H) != ctx.Title;      // đóng/thu nhỏ/đổi tab (đổi tiêu đề)
        var fg = Native.Foreground();
        if (fg != null && fg.Pid != ctx.Pid) lost = true;                            // chuyển sang ứng dụng khác
        var under = Native.WindowAt(rect.X + rect.Width / 2, rect.Y + rect.Height / 2);
        covered = under != null && under.H != ctx.H ? covered + 1 : 0;              // bị cửa sổ khác che (2 nhịp liền)
        if (covered >= 2) lost = true;
        if (lost) { CloseOverlay(); if (!busy) CloseCard(); watch.Stop(); }
    }
}
