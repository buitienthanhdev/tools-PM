using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Drawing.Text;

namespace Zeroxai.ScreenTranslator;

/// <summary>Cửa sổ nổi không viền: luôn trên cùng, không hiện ở taskbar/Alt+Tab, bo góc + đổ bóng.</summary>
class Floating : Form
{
    readonly bool shadow, noActivate;
    public Floating(bool shadow = true, bool noActivate = false)
    {
        this.shadow = shadow; this.noActivate = noActivate;
        FormBorderStyle = FormBorderStyle.None;
        ShowInTaskbar = false;
        TopMost = true;
        StartPosition = FormStartPosition.Manual;
        AutoScaleMode = AutoScaleMode.None;
        BackColor = Theme.Bg;
        KeyPreview = true;
    }
    /// <summary>Hiện mà không lấy focus (vẫn bấm vào được) — dùng cho box đi kèm ảnh dịch.</summary>
    public bool QuietShow;
    protected override bool ShowWithoutActivation => noActivate || QuietShow;
    protected override CreateParams CreateParams
    {
        get
        {
            var cp = base.CreateParams;
            cp.ExStyle |= 0x80; // WS_EX_TOOLWINDOW
            if (noActivate) cp.ExStyle |= 0x08000000; // WS_EX_NOACTIVATE
            if (shadow) cp.ClassStyle |= 0x20000; // CS_DROPSHADOW
            return cp;
        }
    }
    protected override void OnHandleCreated(EventArgs e) { base.OnHandleCreated(e); if (shadow) Native.RoundCorners(Handle); }
}

enum K { Seg, Primary, Ghost, Pill, Note, Label, Sep, Ok }

class Item
{
    public string Text; public K Kind; public Action Click; public bool On, Right, Disabled; public int Group = -1;
    public Rectangle R;
}

/// <summary>Hàng nút vẽ tay (nút nhóm, nút chính, nút phẳng, nhãn, vạch ngăn) — gọn và sắc nét ở mọi DPI.</summary>
class Chips : Control
{
    public readonly List<Item> Items = new();
    public float S = 1f;
    public int Pad = 8;
    Item hot;
    public Chips()
    {
        SetStyle(ControlStyles.OptimizedDoubleBuffer | ControlStyles.AllPaintingInWmPaint | ControlStyles.UserPaint | ControlStyles.ResizeRedraw, true);
        BackColor = Theme.Bg;
    }

    public Item Add(string text, K kind, Action click = null, bool on = false, int group = -1, bool right = false, bool disabled = false)
    {
        var it = new Item { Text = text, Kind = kind, Click = click, On = on, Group = group, Right = right, Disabled = disabled };
        Items.Add(it);
        return it;
    }

    int P(float v) => (int)Math.Round(v * S);
    Font FontOf(Item it) => it.Kind is K.Note or K.Label ? Theme.Px(8.5f, S) : Theme.Px(9f, S,
        it.Kind == K.Primary || (it.Kind == K.Seg && it.On) ? FontStyle.Bold : FontStyle.Regular);

    int W(Item it)
    {
        if (it.Kind == K.Sep) return P(13);
        using var f = FontOf(it);
        int t = TextRenderer.MeasureText(it.Text, f, Size.Empty, TextFormatFlags.NoPadding).Width;
        return t + (it.Kind == K.Label ? P(4) : it.Kind == K.Note ? P(16) : P(20));
    }

    /// <summary>Xếp nút: nút thường từ trái, nút Right từ phải. Trả chiều rộng tối thiểu cần.</summary>
    public int DoLayout()
    {
        int h = P(28), y = (Height - h) / 2, x = P(Pad);
        int prevGroup = -1;
        foreach (var it in Items.Where(i => !i.Right))
        {
            if (it.Group != prevGroup) { if (prevGroup >= 0) x += P(3); if (it.Group >= 0) x += P(3); }
            else if (it.Group < 0) x += 0;
            int w = W(it);
            it.R = new Rectangle(x, it.Kind == K.Sep ? y : (it.Group >= 0 ? y + P(3) : y), w, it.Group >= 0 ? h - P(6) : h);
            x += w + (it.Group >= 0 ? 0 : P(4));
            prevGroup = it.Group;
        }
        if (prevGroup >= 0) x += P(3);
        int left = x;
        x = Width - P(Pad);
        foreach (var it in Items.Where(i => i.Right).Reverse())
        {
            int w = W(it);
            x -= w;
            it.R = new Rectangle(x, y, w, h);
            x -= P(4);
        }
        int rightW = Width - P(Pad) - x;
        Invalidate();
        return left + rightW + P(Pad);
    }

    protected override void OnPaint(PaintEventArgs e)
    {
        var g = e.Graphics;
        g.SmoothingMode = SmoothingMode.AntiAlias;
        g.TextRenderingHint = TextRenderingHint.ClearTypeGridFit;
        foreach (var grp in Items.Where(i => i.Group >= 0).GroupBy(i => i.Group))
        {
            var r = Rectangle.Union(grp.First().R, grp.Last().R);
            r.Inflate(P(3), P(3));
            using var b = new SolidBrush(Theme.Soft);
            using var path = Theme.Round(r, P(8));
            g.FillPath(b, path);
        }
        foreach (var it in Items)
        {
            if (it.Kind == K.Sep)
            {
                using var pen = new Pen(Theme.Line);
                int cx = it.R.X + it.R.Width / 2;
                g.DrawLine(pen, cx, it.R.Y + P(5), cx, it.R.Bottom - P(5));
                continue;
            }
            bool h = it == hot && !it.Disabled && it.Click != null;
            Color? fill = it.Kind switch
            {
                K.Primary => h ? Theme.Ink2 : Theme.Ink,
                K.Seg when it.On => Theme.Bg,
                K.Seg => h ? Theme.Line : null,
                K.Ghost => h ? Theme.Soft : null,
                K.Pill => h ? Theme.Line : Theme.Soft,
                K.Note => Theme.WarnBg,
                _ => null,
            };
            if (fill != null)
            {
                using var b = new SolidBrush(fill.Value);
                using var path = Theme.Round(it.R, P(it.Kind == K.Note ? 6 : 7));
                g.FillPath(b, path);
                if (it.Kind == K.Seg && it.On) { using var pen = new Pen(Theme.Line); g.DrawPath(pen, path); }
            }
            var fg = it.Disabled ? Color.FromArgb(180, 184, 192) : it.Kind switch
            {
                K.Primary => Color.White, K.Note => Theme.Warn, K.Label => Theme.Muted, K.Ok => Theme.Ok,
                K.Seg => it.On || h ? Theme.Ink : Theme.Muted, _ => Theme.Ink,
            };
            using var f = FontOf(it);
            TextRenderer.DrawText(g, it.Text, f, it.R, fg,
                TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter | TextFormatFlags.NoPadding | TextFormatFlags.SingleLine);
        }
    }

    Item At(Point p) => Items.FirstOrDefault(i => i.R.Contains(p) && i.Click != null && !i.Disabled && i.Kind != K.Sep);

    protected override void OnMouseMove(MouseEventArgs e)
    {
        var it = At(e.Location);
        if (it != hot) { hot = it; Cursor = it != null ? Cursors.Hand : Cursors.Default; Invalidate(); }
    }
    protected override void OnMouseLeave(EventArgs e) { hot = null; Invalidate(); }
    protected override void OnMouseDown(MouseEventArgs e)
    {
        if (e.Button != MouseButtons.Left) return;
        var it = At(e.Location);
        if (it == null && FindForm() is Form f) Native.DragMove(f); // chỗ trống: kéo để dời cửa sổ
    }
    protected override void OnMouseUp(MouseEventArgs e)
    {
        if (e.Button == MouseButtons.Left && At(e.Location) is Item it && it == hot) it.Click();
    }

    public Point ScreenBelow(Item it) => PointToScreen(new Point(it.R.Left, it.R.Bottom + P(4)));
}

/// <summary>Menu thả xuống phẳng, nền trắng, viền mảnh (thay giao diện Windows 98 mặc định).</summary>
class MenuLook : ToolStripProfessionalRenderer
{
    public MenuLook() : base(new Colors()) { RoundedEdges = false; }
    class Colors : ProfessionalColorTable
    {
        public override Color MenuItemSelected => Theme.Soft;
        public override Color MenuItemBorder => Theme.Soft;
        public override Color MenuBorder => Theme.Line;
        public override Color ToolStripDropDownBackground => Theme.Bg;
        public override Color ImageMarginGradientBegin => Theme.Bg;
        public override Color ImageMarginGradientMiddle => Theme.Bg;
        public override Color ImageMarginGradientEnd => Theme.Bg;
        public override Color SeparatorDark => Theme.Line;
        public override Color SeparatorLight => Theme.Bg;
        public override Color CheckBackground => Theme.Soft;
        public override Color CheckSelectedBackground => Theme.Line;
        public override Color CheckPressedBackground => Theme.Line;
    }
    public static ContextMenuStrip Menu()
    {
        var m = new ContextMenuStrip { Renderer = new MenuLook(), Font = Theme.F(9.5f), ShowImageMargin = true, Padding = new Padding(4) };
        return m;
    }
    public static void Langs(string current, Action<string> pick, ToolStripItemCollection into)
    {
        foreach (var (code, name) in Api.Langs)
            into.Add(new ToolStripMenuItem(name, null, (_, _) => pick(code)) { Checked = code == current, Padding = new Padding(2, 3, 2, 3) });
    }
}

/// <summary>Nút nổi tròn chữ 文: cửa sổ layered có kênh alpha (mép mịn, bóng mờ). Bấm = chọn vùng, kéo = dời, chuột phải = menu.</summary>
class FabForm : Form
{
    public event Action Activated2, Moved;
    public ContextMenuStrip RightMenu;
    public Action<int> Hotkey;
    protected override void WndProc(ref Message m) { if (m.Msg == 0x312) Hotkey?.Invoke(m.WParam.ToInt32()); base.WndProc(ref m); }
    readonly float s;
    readonly int size, margin;
    bool hover, dragging;
    Point downAt, origin;

    public FabForm(Point? pos)
    {
        FormBorderStyle = FormBorderStyle.None;
        ShowInTaskbar = false;
        TopMost = true;
        StartPosition = FormStartPosition.Manual;
        AutoScaleMode = AutoScaleMode.None;
        var vs = SystemInformation.VirtualScreen;
        var p = pos ?? new Point(vs.Right - 80, vs.Top + (int)(vs.Height * 0.55));
        s = Native.ScaleAt(p.X, p.Y);
        size = (int)(46 * s); margin = (int)(8 * s);
        Bounds = Clamp(new Rectangle(p.X - margin, p.Y - margin, size + 2 * margin, size + 2 * margin));
        new ToolTip { InitialDelay = 500 }.SetToolTip(this, "Dịch vùng màn hình (Ctrl+Alt+T) · chuột phải: menu");
    }

    /// <summary>Góc trên-trái của hình tròn (không tính lề bóng) — lưu vào trạng thái như bản cũ.</summary>
    public Point CirclePos => new(Left + margin, Top + margin);

    Rectangle Clamp(Rectangle r)
    {
        var vs = SystemInformation.VirtualScreen;
        r.X = Math.Clamp(r.X, vs.Left - margin, vs.Right - r.Width + margin);
        r.Y = Math.Clamp(r.Y, vs.Top - margin, vs.Bottom - r.Height + margin);
        return r;
    }

    protected override CreateParams CreateParams
    {
        get { var cp = base.CreateParams; cp.ExStyle |= 0x80000 | 0x80 | 0x08000000; return cp; } // LAYERED | TOOLWINDOW | NOACTIVATE
    }
    protected override bool ShowWithoutActivation => true;
    protected override void OnHandleCreated(EventArgs e) { base.OnHandleCreated(e); Redraw(); }

    void Redraw()
    {
        using var bmp = new Bitmap(Width, Height, PixelFormat.Format32bppArgb);
        using (var g = Graphics.FromImage(bmp))
        {
            g.SmoothingMode = SmoothingMode.AntiAlias;
            g.TextRenderingHint = TextRenderingHint.AntiAliasGridFit;
            // Bóng mờ: vài vòng đồng tâm alpha thấp lệch xuống dưới
            for (int i = margin; i > 0; i--)
            {
                using var sb = new SolidBrush(Color.FromArgb((int)(5 + 3 * (margin - i) / (float)margin * 4), 0, 0, 0));
                g.FillEllipse(sb, margin - i * 0.8f, margin - i * 0.6f + 2 * s, size + i * 1.6f, size + i * 1.6f);
            }
            var c = new RectangleF(margin, margin, size, size);
            using (var lg = new LinearGradientBrush(c, hover ? Color.FromArgb(55, 65, 81) : Color.FromArgb(31, 41, 55), Theme.Ink, 90f))
                g.FillEllipse(lg, c);
            using (var ring = new Pen(Color.FromArgb(40, 255, 255, 255), 1f)) g.DrawEllipse(ring, c.X + 0.5f, c.Y + 0.5f, c.Width - 1, c.Height - 1);
            using var f = new Font("Microsoft YaHei UI", 17f * s, FontStyle.Bold, GraphicsUnit.Pixel);
            using var sf = new StringFormat { Alignment = StringAlignment.Center, LineAlignment = StringAlignment.Center };
            g.DrawString("文", f, Brushes.White, new RectangleF(c.X, c.Y + s, c.Width, c.Height), sf);
        }
        Native.SetLayeredBitmap(this, bmp);
    }

    protected override void OnMouseEnter(EventArgs e) { hover = true; Redraw(); }
    protected override void OnMouseLeave(EventArgs e) { hover = false; Redraw(); }
    protected override void OnMouseDown(MouseEventArgs e)
    {
        if (e.Button == MouseButtons.Left) { downAt = Cursor.Position; origin = Location; dragging = false; Capture = true; }
    }
    protected override void OnMouseMove(MouseEventArgs e)
    {
        if (e.Button != MouseButtons.Left) return;
        var c = Cursor.Position;
        if (!dragging && Math.Abs(c.X - downAt.X) + Math.Abs(c.Y - downAt.Y) > 4) dragging = true;
        if (dragging) Bounds = Clamp(new Rectangle(origin.X + c.X - downAt.X, origin.Y + c.Y - downAt.Y, Width, Height));
    }
    protected override void OnMouseUp(MouseEventArgs e)
    {
        Capture = false;
        if (e.Button == MouseButtons.Right) { RightMenu?.Show(Cursor.Position); return; }
        if (e.Button != MouseButtons.Left) return;
        if (dragging) { dragging = false; Moved?.Invoke(); } else Activated2?.Invoke();
    }
}

/// <summary>Chọn vùng như Snipping Tool: màn hình đóng băng, phủ tối, vùng đang chọn sáng rõ, có kích thước.</summary>
class SelectForm : Form
{
    public event Action<Rectangle, byte[]> Picked;
    readonly Bitmap shot, dark;
    readonly Rectangle vs;
    readonly float s;
    Point? a;
    Rectangle sel;

    public SelectForm(Bitmap shot, Rectangle vs)
    {
        this.shot = shot; this.vs = vs;
        FormBorderStyle = FormBorderStyle.None;
        ShowInTaskbar = false;
        TopMost = true;
        StartPosition = FormStartPosition.Manual;
        AutoScaleMode = AutoScaleMode.None;
        Bounds = vs;
        Cursor = Cursors.Cross;
        KeyPreview = true;
        DoubleBuffered = true;
        s = Native.ScaleAt(Cursor.Position.X, Cursor.Position.Y);
        dark = new Bitmap(shot.Width, shot.Height, PixelFormat.Format32bppArgb);
        using var g = Graphics.FromImage(dark);
        using var ia = new ImageAttributes();
        float k = 0.45f;
        ia.SetColorMatrix(new ColorMatrix(new[] { new[] { k, 0, 0, 0, 0f }, new[] { 0, k, 0, 0, 0f }, new[] { 0, 0, k, 0, 0f }, new[] { 0, 0, 0, 1f, 0 }, new[] { 0, 0, 0, 0, 1f } }));
        g.DrawImage(shot, new Rectangle(0, 0, shot.Width, shot.Height), 0, 0, shot.Width, shot.Height, GraphicsUnit.Pixel, ia);
    }

    protected override void OnShown(EventArgs e) { base.OnShown(e); Activate(); Focus(); }
    protected override void OnKeyDown(KeyEventArgs e) { if (e.KeyCode == Keys.Escape) Close(); }

    static Rectangle Norm(Point p, Point q) => Rectangle.FromLTRB(Math.Min(p.X, q.X), Math.Min(p.Y, q.Y), Math.Max(p.X, q.X), Math.Max(p.Y, q.Y));

    protected override void OnMouseDown(MouseEventArgs e)
    {
        if (e.Button == MouseButtons.Right) { Close(); return; }
        a = e.Location; sel = Rectangle.Empty;
    }
    protected override void OnMouseMove(MouseEventArgs e)
    {
        if (a == null) return;
        var old = sel;
        sel = Norm(a.Value, e.Location);
        var dirty = Rectangle.Union(old, sel);
        dirty.Inflate((int)(60 * s), (int)(40 * s));
        Invalidate(dirty);
    }
    protected override void OnMouseUp(MouseEventArgs e)
    {
        if (a == null) return;
        var r = Norm(a.Value, e.Location);
        a = null;
        byte[] png = null;
        if (r.Width >= 12 && r.Height >= 12)
        {   // cắt từ ảnh đóng băng trước khi đóng (đóng là giải phóng ảnh)
            using var crop = shot.Clone(r, shot.PixelFormat);
            png = Fmt.Png(crop);
        }
        Close();
        if (png != null) Picked?.Invoke(new Rectangle(r.X + vs.X, r.Y + vs.Y, r.Width, r.Height), png);
    }

    void Pill(Graphics g, string text, Point at, bool center)
    {
        using var f = Theme.Px(10f, s);
        var sz = TextRenderer.MeasureText(text, f);
        var r = new Rectangle(center ? at.X - sz.Width / 2 - (int)(10 * s) : at.X, at.Y, sz.Width + (int)(20 * s), sz.Height + (int)(8 * s));
        using var b = new SolidBrush(Color.FromArgb(220, 17, 24, 39));
        using var p = Theme.Round(r, r.Height / 2f);
        g.FillPath(b, p);
        TextRenderer.DrawText(g, text, f, r, Color.White, TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter);
    }

    protected override void OnPaint(PaintEventArgs e)
    {
        var g = e.Graphics;
        g.SmoothingMode = SmoothingMode.AntiAlias;
        g.DrawImage(dark, e.ClipRectangle, e.ClipRectangle, GraphicsUnit.Pixel);
        // Hướng dẫn ở giữa phía trên màn hình đang có chuột
        var scr = Screen.FromPoint(Cursor.Position).Bounds;
        Pill(g, "Kéo chuột để chọn vùng cần dịch  ·  Esc để huỷ", new Point(scr.X - vs.X + scr.Width / 2, scr.Y - vs.Y + (int)(24 * s)), true);
        if (sel.Width > 1 && sel.Height > 1)
        {
            g.DrawImage(shot, sel, sel, GraphicsUnit.Pixel);
            using var pen = new Pen(Color.FromArgb(96, 165, 250), Math.Max(1.5f, 1.5f * s));
            g.DrawRectangle(pen, sel);
            int hs = (int)(3.5f * s);
            foreach (var (hx, hy) in new[] { (sel.Left, sel.Top), (sel.Right, sel.Top), (sel.Left, sel.Bottom), (sel.Right, sel.Bottom) })
            {
                g.FillEllipse(Brushes.White, hx - hs, hy - hs, 2 * hs, 2 * hs);
                g.DrawEllipse(pen, hx - hs, hy - hs, 2 * hs, 2 * hs);
            }
            int ly = sel.Top - (int)(30 * s);
            Pill(g, $"{sel.Width} × {sel.Height}", new Point(sel.Left, ly < 0 ? sel.Bottom + (int)(6 * s) : ly), false);
        }
    }

    protected override void Dispose(bool d) { if (d) dark.Dispose(); base.Dispose(d); }
}

/// <summary>Ảnh dịch phủ đúng chỗ vùng đã chọn (lớp hiển thị riêng, không sửa ứng dụng bên dưới). Kéo để dời.</summary>
class OverlayForm : Floating
{
    public OverlayForm(Image img, Rectangle rect, double alpha) : base(shadow: false, noActivate: true)
    {
        Bounds = rect;
        BackgroundImage = img;
        BackgroundImageLayout = ImageLayout.Stretch;
        Opacity = alpha;
        Cursor = Cursors.SizeAll;
        DoubleBuffered = true;
    }
    // Kéo tay (không dùng vòng kéo của hệ thống) để LocationChanged chạy liên tục: thanh công cụ + box văn bản đi theo mượt
    Point? grab;
    protected override void OnMouseDown(MouseEventArgs e) { if (e.Button == MouseButtons.Left) { grab = e.Location; Capture = true; } }
    protected override void OnMouseMove(MouseEventArgs e)
    {
        if (grab is Point g)
        {
            var c = Cursor.Position;
            Location = new Point(c.X - g.X, c.Y - g.Y);
        }
    }
    protected override void OnMouseUp(MouseEventArgs e) { grab = null; Capture = false; }
    // mất capture (Alt+Tab, hộp thoại hệ thống) giữa lúc kéo: thôi kéo, không để ảnh dịch bám theo chuột
    protected override void OnMouseCaptureChanged(EventArgs e) { if (!Capture) grab = null; base.OnMouseCaptureChanged(e); }
}

/// <summary>Thẻ kết quả dạng chữ (khi đang dịch, khi lỗi, hoặc khi chọn "Dạng chữ").</summary>
class CardForm : Floating
{
    public readonly Chips Head, Foot;
    public readonly RichTextBox Body;
    public readonly float S;

    /// <param name="side">box đi kèm ảnh dịch: cao theo vùng chọn + thanh công cụ, không đặt bên dưới (chỗ của thanh công cụ)</param>
    public CardForm(Rectangle near, bool side = false)
    {
        S = Native.ScaleAt(near.Right, near.Top);
        int w = (int)((side ? 420 : 470) * S);
        int h = side ? Math.Clamp(near.Height, (int)(300 * S), (int)(480 * S)) : (int)(330 * S);
        Bounds = Place(near, w, h, side);
        Padding = new Padding(1);
        BackColor = Theme.Line;
        Head = new Chips { Dock = DockStyle.Top, Height = (int)(46 * S), S = S, Pad = 12 };
        Foot = new Chips { Dock = DockStyle.Bottom, Height = (int)(48 * S), S = S, Pad = 12 };
        Body = new RichTextBox
        {
            Dock = DockStyle.Fill, BorderStyle = BorderStyle.None, ReadOnly = true, BackColor = Theme.Bg, ForeColor = Theme.Ink,
            DetectUrls = false, ScrollBars = RichTextBoxScrollBars.Vertical, Font = Theme.F(10.5f),
        };
        var inner = new Panel { Dock = DockStyle.Fill, BackColor = Theme.Bg, Padding = new Padding((int)(16 * S), (int)(10 * S), (int)(8 * S), (int)(6 * S)) };
        inner.Controls.Add(Body);
        Body.GotFocus += (_, _) => HideCaret(Body.Handle); // chỉ đọc: không hiện con trỏ nhấp nháy
        var l1 = new Panel { Dock = DockStyle.Top, Height = 1, BackColor = Theme.Line };
        var l2 = new Panel { Dock = DockStyle.Bottom, Height = 1, BackColor = Theme.Line };
        Controls.Add(inner); Controls.Add(l1); Controls.Add(l2); Controls.Add(Head); Controls.Add(Foot);
        Head.Resize += (_, _) => Head.DoLayout();
        Foot.Resize += (_, _) => Foot.DoLayout();
    }

    /// <summary>Đặt thẻ cạnh vùng chọn mà không che vùng đó: phải → trái → dưới → trên; cuối cùng kẹp trong màn hình.</summary>
    Rectangle Place(Rectangle r, int w, int h, bool side)
    {
        var wa = Screen.FromRectangle(r).WorkingArea;
        int g = (int)(12 * S);
        int cy(int y) => Math.Clamp(y, wa.Top, Math.Max(wa.Top, wa.Bottom - h));
        int cx(int x) => Math.Clamp(x, wa.Left, Math.Max(wa.Left, wa.Right - w));
        if (r.Right + g + w <= wa.Right) return new(r.Right + g, cy(r.Top), w, h);
        if (r.Left - g - w >= wa.Left) return new(r.Left - g - w, cy(r.Top), w, h);
        if (!side && r.Bottom + g + h <= wa.Bottom) return new(cx(r.Left), r.Bottom + g, w, h);
        if (r.Top - g - h >= wa.Top) return new(cx(r.Left), r.Top - g - h, w, h);
        return new(cx(r.Right - w), cy(r.Bottom - h), w, h);
    }

    [System.Runtime.InteropServices.DllImport("user32.dll")] static extern bool HideCaret(IntPtr h);

    public void Relayout() { Head.DoLayout(); Foot.DoLayout(); }

    /// <summary>Hướng đọc của đoạn đang ghi (EM_SETPARAFORMAT); WinForms chỉ cho đặt hướng cho cả ô chữ.</summary>
    void SetRtl(bool rtl)
    {
        var pf = new byte[156]; // PARAFORMAT
        BitConverter.TryWriteBytes(pf.AsSpan(0), pf.Length);
        BitConverter.TryWriteBytes(pf.AsSpan(4), 0x10000); // PFM_RTLPARA
        pf[10] = (byte)(rtl ? 1 : 0);                      // wEffects = PFE_RTLPARA
        SendMessage(Body.Handle, 0x447, IntPtr.Zero, pf);
    }

    [System.Runtime.InteropServices.DllImport("user32.dll")] static extern IntPtr SendMessage(IntPtr h, int msg, IntPtr w, byte[] l);

    public void Write(string text, Color color, float pt = 10.5f, FontStyle st = FontStyle.Regular, string family = null,
        HorizontalAlignment align = HorizontalAlignment.Left, int indent = 0, bool rtl = false)
    {
        Body.SelectionStart = Body.TextLength;
        Body.SelectionLength = 0;
        Body.SelectionFont = new Font(family ?? Theme.UiFont, pt, st);
        Body.SelectionColor = color;
        Body.SelectionAlignment = align;
        Body.SelectionIndent = indent;
        SetRtl(rtl);
        Body.AppendText(text);
    }
}

/// <summary>Hộp đăng nhập admin ZEROXAI. Mật khẩu chỉ gửi tới máy chủ một lần, không lưu lại.</summary>
class LoginForm : Form
{
    static LoginForm open;

    /// <returns>true khi đã đăng nhập xong</returns>
    public static bool Ask(Api api)
    {
        if (open != null) { open.Activate(); return false; }
        using var f = open = new LoginForm(api);
        try { return f.ShowDialog() == DialogResult.OK; } finally { open = null; }
    }

    LoginForm(Api api)
    {
        var at = Cursor.Position;
        float s = Native.ScaleAt(at.X, at.Y);
        int P(int v) => (int)(v * s);
        Text = $"Đăng nhập {new Uri(api.Base).Host}";
        FormBorderStyle = FormBorderStyle.FixedDialog;
        MaximizeBox = MinimizeBox = false;
        TopMost = true;
        AutoScaleMode = AutoScaleMode.None;
        BackColor = Theme.Bg; ForeColor = Theme.Ink; Font = Theme.F(10f);
        ClientSize = new Size(P(340), P(262));
        StartPosition = FormStartPosition.Manual;
        var wa = Screen.FromPoint(at).WorkingArea;
        Location = new Point(wa.Left + (wa.Width - Width) / 2, wa.Top + (wa.Height - Height) / 2);

        Label L(string t, int y, int h, Color c) => new() { Text = t, ForeColor = c, Bounds = new Rectangle(P(20), P(y), P(300), P(h)) };
        var name = new TextBox { Bounds = new Rectangle(P(20), P(66), P(300), P(28)), AccessibleName = "Tên đăng nhập" };
        var pass = new TextBox { Bounds = new Rectangle(P(20), P(126), P(300), P(28)), UseSystemPasswordChar = true, AccessibleName = "Mật khẩu" };
        var err = L("", 160, 44, Theme.Err);
        var ok = new Button { Text = "Đăng nhập", Bounds = new Rectangle(P(20), P(212), P(300), P(34)), FlatStyle = FlatStyle.Flat, BackColor = Theme.Ink, ForeColor = Theme.Bg };
        var esc = new Button { DialogResult = DialogResult.Cancel, Bounds = new Rectangle(-100, -100, 10, 10), TabStop = false };
        ok.Click += async (_, _) =>
        {
            ok.Enabled = false; err.Text = "";
            try { await api.SignIn(name.Text.Trim(), pass.Text); DialogResult = DialogResult.OK; }
            catch (Exception e) { if (!IsDisposed) { err.Text = e.Message; ok.Enabled = true; pass.Focus(); pass.SelectAll(); } }
        };
        Controls.AddRange(new Control[] { L("Tài khoản admin, chỉ cần nhập một lần.", 12, 22, Theme.Muted), L("Tên đăng nhập", 42, 22, Theme.Ink), name,
            L("Mật khẩu", 102, 22, Theme.Ink), pass, err, ok, esc });
        AcceptButton = ok; CancelButton = esc;
        Shown += (_, _) => { Activate(); name.Focus(); };
    }
}
