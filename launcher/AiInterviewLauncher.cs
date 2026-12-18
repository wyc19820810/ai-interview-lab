using System;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
using System.Net;
using System.Net.NetworkInformation;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading.Tasks;
using System.Windows.Forms;

[assembly: AssemblyTitle("AI 模拟面试启动器")]
[assembly: AssemblyDescription("AI 模拟面试与能力提升平台一键配置启动器")]
[assembly: AssemblyVersion("1.0.0.0")]

namespace AiInterviewLauncher
{
    internal sealed class LauncherOptions
    {
        public string ProjectRoot = null;
        public int Port = 3000;
        public bool NoBrowser = false;
        public string LogFile = null;
        public bool Valid = true;
        public string Error = "";

        public static LauncherOptions Parse(string[] args)
        {
            LauncherOptions options = new LauncherOptions();

            for (int i = 0; i < args.Length; i++)
            {
                string arg = args[i];

                if (arg == "--no-browser")
                {
                    options.NoBrowser = true;
                }
                else if (arg == "--project-root")
                {
                    if (i + 1 >= args.Length)
                    {
                        options.Valid = false;
                        options.Error = "--project-root 缺少路径参数。";
                        return options;
                    }

                    options.ProjectRoot = args[++i];
                }
                else if (arg.StartsWith("--project-root=", StringComparison.OrdinalIgnoreCase))
                {
                    options.ProjectRoot = arg.Substring("--project-root=".Length);
                }
                else if (arg == "--port")
                {
                    int port;

                    if (
                        i + 1 >= args.Length ||
                        !Int32.TryParse(args[++i], out port) ||
                        port < 1 ||
                        port > 65535
                    )
                    {
                        options.Valid = false;
                        options.Error = "--port 必须是 1-65535 的数字。";
                        return options;
                    }

                    options.Port = port;
                }
                else if (arg.StartsWith("--port=", StringComparison.OrdinalIgnoreCase))
                {
                    int port;

                    if (
                        !Int32.TryParse(
                            arg.Substring("--port=".Length),
                            out port
                        ) ||
                        port < 1 ||
                        port > 65535
                    )
                    {
                        options.Valid = false;
                        options.Error = "--port 必须是 1-65535 的数字。";
                        return options;
                    }

                    options.Port = port;
                }
                else if (arg == "--log-file")
                {
                    if (i + 1 < args.Length)
                    {
                        options.LogFile = args[++i];
                    }
                }
                else if (arg.StartsWith("--log-file=", StringComparison.OrdinalIgnoreCase))
                {
                    options.LogFile = arg.Substring("--log-file=".Length);
                }
            }

            return options;
        }
    }

    internal static class Program
    {
        [STAThread]
        private static void Main(string[] args)
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);

            LauncherOptions options = LauncherOptions.Parse(args);

            if (!options.Valid)
            {
                MessageBox.Show(
                    options.Error,
                    "AI 模拟面试启动器",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error
                );
                return;
            }

            string root = null;

            if (!String.IsNullOrWhiteSpace(options.ProjectRoot))
            {
                root = Path.GetFullPath(options.ProjectRoot);

                if (!IsProjectRoot(root))
                {
                    MessageBox.Show(
                        "指定的项目目录无效，未找到 package.json、.env.example 或 backend/scripts/init-db.js。",
                        "AI 模拟面试启动器",
                        MessageBoxButtons.OK,
                        MessageBoxIcon.Error
                    );
                    return;
                }
            }
            else
            {
                root = FindProjectRoot(AppDomain.CurrentDomain.BaseDirectory);

                if (root == null)
                {
                    root = FindProjectRoot(Environment.CurrentDirectory);
                }

                if (root == null)
                {
                    MessageBox.Show(
                        "未找到项目目录。请把本程序放在项目根目录（与 package.json 同级）后重试。",
                        "AI 模拟面试启动器",
                        MessageBoxButtons.OK,
                        MessageBoxIcon.Error
                    );
                    return;
                }
            }

            if (!File.Exists(Path.Combine(root, ".env.example")))
            {
                MessageBox.Show(
                    "项目中缺少 .env.example，无法生成 .env.local。",
                    "AI 模拟面试启动器",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error
                );
                return;
            }

            if (!File.Exists(Path.Combine(root, "launcher", "check-setup.cjs")))
            {
                MessageBox.Show(
                    "项目中缺少 launcher/check-setup.cjs。请使用完整的项目文件运行启动器。",
                    "AI 模拟面试启动器",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error
                );
                return;
            }

            if (!ExistsInPath("node.exe") || !ExistsInPath("npm.cmd"))
            {
                MessageBox.Show(
                    "未检测到 Node.js 或 npm。请先安装 Node.js 22 LTS 或更高版本。",
                    "AI 模拟面试启动器",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error
                );
                return;
            }

            Application.Run(new LauncherForm(options, root));
        }

        private static bool IsProjectRoot(string dir)
        {
            if (String.IsNullOrWhiteSpace(dir))
            {
                return false;
            }

            return File.Exists(Path.Combine(dir, "package.json")) &&
                File.Exists(Path.Combine(dir, ".env.example")) &&
                File.Exists(Path.Combine(dir, "backend", "scripts", "init-db.js"));
        }

        private static string FindProjectRoot(string startDir)
        {
            if (String.IsNullOrWhiteSpace(startDir))
            {
                return null;
            }

            string dir = startDir;

            for (int i = 0; i < 12 && !String.IsNullOrWhiteSpace(dir); i++)
            {
                if (IsProjectRoot(dir))
                {
                    return dir;
                }

                DirectoryInfo parent = Directory.GetParent(dir);

                if (parent == null)
                {
                    break;
                }

                dir = parent.FullName;
            }

            return null;
        }

        private static bool ExistsInPath(string fileName)
        {
            string path = Environment.GetEnvironmentVariable("PATH") ?? "";
            string[] dirs = path.Split(';');

            for (int i = 0; i < dirs.Length; i++)
            {
                string dir = dirs[i].Trim().Trim('"');

                if (dir.Length == 0)
                {
                    continue;
                }

                try
                {
                    if (File.Exists(Path.Combine(dir, fileName)))
                    {
                        return true;
                    }
                }
                catch
                {
                }
            }

            return false;
        }
    }

    internal sealed class LauncherForm : Form
    {
        private const int HeaderHeight = 96;
        private const int FooterHeight = 72;

        private readonly string _root;
        private readonly int _port;
        private readonly bool _noBrowser;
        private readonly string _logFile;
        private readonly string _envPath;
        private readonly string _examplePath;
        private readonly string _checkScriptPath;
        private readonly Image _logoImage;
        private readonly Icon _formIcon;
        private readonly Icon _trayGraphic;
        private readonly object _logFileLock = new object();

        private TextBox _apiBox;
        private TextBox _dbPasswordBox;
        private CheckBox _showSecrets;
        private TextBox _logBox;
        private Label _statusLabel;
        private Label _runTitleLabel;
        private ProgressBar _progress;
        private Panel _setupPanel;
        private Panel _runPanel;
        private FlowLayoutPanel _setupButtons;
        private FlowLayoutPanel _runButtons;
        private Button _confirmButton;
        private Button _exitSetupButton;
        private Button _stopButton;
        private Button _reconfigureButton;
        private NotifyIcon _trayIcon;

        private Process _devProcess;
        private Process _activeSetupProcess;
        private bool _busy;
        private bool _devRunning;
        private bool _devExitHandled;
        private bool _exiting;
        private bool _allowClose;
        private bool _configuredBefore;

        public LauncherForm(LauncherOptions options, string root)
        {
            _root = root;
            _port = options.Port;
            _noBrowser = options.NoBrowser;
            _logFile = options.LogFile;
            _envPath = Path.Combine(root, ".env.local");
            _examplePath = Path.Combine(root, ".env.example");
            _checkScriptPath = Path.Combine(root, "launcher", "check-setup.cjs");
            _logoImage = LoadLogoImage();
            _formIcon = CreateIconFromImage(_logoImage, 48);
            _trayGraphic = CreateIconFromImage(_logoImage, 32);
            _configuredBefore = IsConfigured();

            InitializeComponent();
            AddTrayIcon();

            this.Shown += LauncherForm_Shown;
            this.FormClosing += LauncherForm_FormClosing;

            if (_configuredBefore)
            {
                ShowRunPanel();
                _statusLabel.Text = "准备启动...";
            }
            else
            {
                ShowSetupPanel(File.Exists(_envPath));
            }
        }

        [DllImport("user32.dll", CharSet = CharSet.Auto)]
        private static extern bool DestroyIcon(IntPtr hIcon);

        private static Image LoadLogoImage()
        {
            try
            {
                Assembly assembly = Assembly.GetExecutingAssembly();
                string resourceName = null;
                string[] names = assembly.GetManifestResourceNames();

                for (int i = 0; i < names.Length; i++)
                {
                    if (
                        names[i] == "InterGaugeLogo.jpg" ||
                        names[i].EndsWith(
                            "InterGaugeLogo.jpg",
                            StringComparison.OrdinalIgnoreCase
                        )
                    )
                    {
                        resourceName = names[i];
                        break;
                    }
                }

                if (resourceName == null)
                {
                    return null;
                }

                using (
                    Stream stream = assembly.GetManifestResourceStream(resourceName)
                )
                {
                    if (stream == null)
                    {
                        return null;
                    }

                    using (Image original = Image.FromStream(stream))
                    {
                        return new Bitmap(original);
                    }
                }
            }
            catch
            {
                return null;
            }
        }

        private static Icon CreateIconFromImage(Image source, int size)
        {
            if (source == null)
            {
                return new Icon(SystemIcons.Application, size, size);
            }

            try
            {
                using (
                    Bitmap bitmap = new Bitmap(
                        size,
                        size,
                        PixelFormat.Format32bppArgb
                    )
                )
                {
                    using (Graphics graphics = Graphics.FromImage(bitmap))
                    {
                        graphics.Clear(Color.Transparent);
                        graphics.InterpolationMode =
                            InterpolationMode.HighQualityBicubic;
                        graphics.SmoothingMode = SmoothingMode.HighQuality;
                        graphics.PixelOffsetMode = PixelOffsetMode.HighQuality;
                        graphics.CompositingQuality =
                            CompositingQuality.HighQuality;
                        graphics.DrawImage(
                            source,
                            new Rectangle(0, 0, size, size)
                        );
                    }

                    IntPtr hIcon = bitmap.GetHicon();

                    try
                    {
                        using (Icon temporary = Icon.FromHandle(hIcon))
                        {
                            return (Icon)temporary.Clone();
                        }
                    }
                    finally
                    {
                        DestroyIcon(hIcon);
                    }
                }
            }
            catch
            {
                return new Icon(SystemIcons.Application, size, size);
            }
        }

        private void InitializeComponent()
        {
            this.SuspendLayout();
            this.AutoScaleDimensions = new SizeF(96F, 96F);
            this.AutoScaleMode = AutoScaleMode.Dpi;
            this.ClientSize = new Size(720, 640);
            this.Text = "AI 模拟面试启动器";
            this.StartPosition = FormStartPosition.CenterScreen;
            this.FormBorderStyle = FormBorderStyle.FixedSingle;
            this.MaximizeBox = false;
            this.MinimizeBox = false;
            this.ShowIcon = true;
            this.Icon = _formIcon;
            this.BackColor = Color.White;
            this.Font = new Font("Microsoft YaHei UI", 9F);
            this.DoubleBuffered = true;

            TableLayoutPanel rootLayout = new TableLayoutPanel();
            rootLayout.Dock = DockStyle.Fill;
            rootLayout.ColumnCount = 1;
            rootLayout.RowCount = 3;
            rootLayout.Margin = Padding.Empty;
            rootLayout.Padding = Padding.Empty;
            rootLayout.BackColor = Color.White;
            rootLayout.ColumnStyles.Add(
                new ColumnStyle(SizeType.Percent, 100F)
            );
            rootLayout.RowStyles.Add(
                new RowStyle(SizeType.Absolute, HeaderHeight)
            );
            rootLayout.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));
            rootLayout.RowStyles.Add(
                new RowStyle(SizeType.Absolute, FooterHeight)
            );

            Panel header = BuildHeader();
            Panel content = new Panel();
            content.Dock = DockStyle.Fill;
            content.BackColor = Color.White;
            content.Margin = Padding.Empty;

            _setupPanel = BuildSetupPanel();
            _runPanel = BuildRunPanel();
            content.Controls.Add(_setupPanel);
            content.Controls.Add(_runPanel);

            Panel footer = BuildFooter();

            rootLayout.Controls.Add(header, 0, 0);
            rootLayout.Controls.Add(content, 0, 1);
            rootLayout.Controls.Add(footer, 0, 2);
            this.Controls.Add(rootLayout);

            _setupPanel.Visible = false;
            _runPanel.Visible = false;
            _setupButtons.Visible = false;
            _runButtons.Visible = false;

            this.ResumeLayout(false);
        }

        private Panel BuildHeader()
        {
            Panel header = new Panel();
            header.Dock = DockStyle.Fill;
            header.BackColor = Color.FromArgb(250, 250, 250);
            header.Margin = Padding.Empty;

            PictureBox logo = new PictureBox();
            logo.Location = new Point(28, 20);
            logo.Size = new Size(56, 56);
            logo.SizeMode = PictureBoxSizeMode.Zoom;
            logo.BackColor = Color.Transparent;

            if (_logoImage != null)
            {
                logo.Image = _logoImage;
            }

            Label title = new Label();
            title.Text = "AI 模拟面试";
            title.AutoSize = true;
            title.Location = new Point(100, 16);
            title.Font = new Font(
                "Microsoft YaHei UI",
                16F,
                FontStyle.Bold
            );
            title.ForeColor = Color.FromArgb(17, 24, 39);

            Label subtitle = new Label();
            subtitle.Text = "面衡 · InterGauge  一键启动";
            subtitle.AutoSize = true;
            subtitle.Location = new Point(102, 54);
            subtitle.Font = new Font("Microsoft YaHei UI", 9.5F);
            subtitle.ForeColor = Color.FromArgb(107, 114, 128);

            Panel line = new Panel();
            line.Dock = DockStyle.Bottom;
            line.Height = 1;
            line.BackColor = Color.FromArgb(229, 231, 235);

            header.Controls.Add(logo);
            header.Controls.Add(title);
            header.Controls.Add(subtitle);
            header.Controls.Add(line);

            return header;
        }

        private Panel BuildSetupPanel()
        {
            Panel panel = new Panel();
            panel.Dock = DockStyle.Fill;
            panel.BackColor = Color.White;
            panel.Margin = Padding.Empty;

            Label title = new Label();
            title.Text = "首次运行配置";
            title.AutoSize = true;
            title.Location = new Point(32, 14);
            title.Font = new Font(
                "Microsoft YaHei UI",
                16F,
                FontStyle.Bold
            );
            title.ForeColor = Color.FromArgb(17, 24, 39);

            Label description = new Label();
            description.Text =
                "输入 DeepSeek API Key 和 MySQL 密码；确认后会自动安装依赖、初始化数据库、导入题库并启动网站。\r\nAPI Key 可在 https://platform.deepseek.com/ 获取。";
            description.Location = new Point(32, 54);
            description.Size = new Size(656, 54);
            description.Font = new Font("Microsoft YaHei UI", 9.5F);
            description.ForeColor = Color.FromArgb(75, 85, 99);

            Label apiLabel = new Label();
            apiLabel.Text = "DeepSeek API Key";
            apiLabel.AutoSize = true;
            apiLabel.Location = new Point(32, 116);
            apiLabel.Font = new Font(
                "Microsoft YaHei UI",
                9.5F,
                FontStyle.Bold
            );
            apiLabel.ForeColor = Color.FromArgb(31, 41, 55);

            _apiBox = new TextBox();
            _apiBox.Location = new Point(32, 140);
            _apiBox.Size = new Size(656, 34);
            _apiBox.Font = new Font("Microsoft YaHei UI", 10.5F);
            _apiBox.BorderStyle = BorderStyle.FixedSingle;
            _apiBox.UseSystemPasswordChar = true;
            _apiBox.TabIndex = 0;

            _showSecrets = new CheckBox();
            _showSecrets.Text = "显示输入内容";
            _showSecrets.AutoSize = true;
            _showSecrets.Location = new Point(32, 184);
            _showSecrets.Font = new Font("Microsoft YaHei UI", 9F);
            _showSecrets.ForeColor = Color.FromArgb(75, 85, 99);
            _showSecrets.TabIndex = 2;
            _showSecrets.CheckedChanged += delegate
            {
                _apiBox.UseSystemPasswordChar = !_showSecrets.Checked;
                _dbPasswordBox.UseSystemPasswordChar = !_showSecrets.Checked;
            };

            Label dbLabel = new Label();
            dbLabel.Text = "MySQL 密码（root）";
            dbLabel.AutoSize = true;
            dbLabel.Location = new Point(32, 218);
            dbLabel.Font = new Font(
                "Microsoft YaHei UI",
                9.5F,
                FontStyle.Bold
            );
            dbLabel.ForeColor = Color.FromArgb(31, 41, 55);

            _dbPasswordBox = new TextBox();
            _dbPasswordBox.Location = new Point(32, 242);
            _dbPasswordBox.Size = new Size(656, 34);
            _dbPasswordBox.Font = new Font("Microsoft YaHei UI", 10.5F);
            _dbPasswordBox.BorderStyle = BorderStyle.FixedSingle;
            _dbPasswordBox.UseSystemPasswordChar = true;
            _dbPasswordBox.TabIndex = 1;

            Label note = new Label();
            note.Text =
                "MySQL 密码会先进行 URL 编码；用户名、主机和数据库名沿用模板配置。\r\n配置写入项目根目录的 .env.local，不会把真实密钥写入 .env.example。";
            note.Location = new Point(32, 288);
            note.Size = new Size(656, 54);
            note.Font = new Font("Microsoft YaHei UI", 8.5F);
            note.ForeColor = Color.FromArgb(107, 114, 128);

            Label nextNote = new Label();
            nextNote.Text =
                "首次确认后会执行 npm install、npm run db:init、npm run db:seed-questions 和 npm run dev。\r\n以后再次打开会先自检；已完成的步骤会自动跳过。";
            nextNote.Location = new Point(32, 354);
            nextNote.Size = new Size(656, 54);
            nextNote.Font = new Font("Microsoft YaHei UI", 8.5F);
            nextNote.ForeColor = Color.FromArgb(107, 114, 128);

            panel.Controls.Add(title);
            panel.Controls.Add(description);
            panel.Controls.Add(apiLabel);
            panel.Controls.Add(_apiBox);
            panel.Controls.Add(_showSecrets);
            panel.Controls.Add(dbLabel);
            panel.Controls.Add(_dbPasswordBox);
            panel.Controls.Add(note);
            panel.Controls.Add(nextNote);

            return panel;
        }

        private Panel BuildRunPanel()
        {
            Panel panel = new Panel();
            panel.Dock = DockStyle.Fill;
            panel.BackColor = Color.White;
            panel.Margin = Padding.Empty;

            _runTitleLabel = new Label();
            _runTitleLabel.Text = "运行状态";
            _runTitleLabel.AutoSize = true;
            _runTitleLabel.Location = new Point(32, 14);
            _runTitleLabel.Font = new Font(
                "Microsoft YaHei UI",
                14F,
                FontStyle.Bold
            );
            _runTitleLabel.ForeColor = Color.FromArgb(17, 24, 39);

            _statusLabel = new Label();
            _statusLabel.Text = "准备启动...";
            _statusLabel.AutoEllipsis = true;
            _statusLabel.Location = new Point(32, 52);
            _statusLabel.Size = new Size(656, 28);
            _statusLabel.Font = new Font(
                "Microsoft YaHei UI",
                12F,
                FontStyle.Bold
            );
            _statusLabel.ForeColor = Color.FromArgb(37, 99, 235);

            _progress = new ProgressBar();
            _progress.Location = new Point(32, 84);
            _progress.Size = new Size(656, 8);
            _progress.Style = ProgressBarStyle.Marquee;
            _progress.Visible = false;

            _logBox = new TextBox();
            _logBox.Location = new Point(32, 102);
            _logBox.Size = new Size(656, 344);
            _logBox.Multiline = true;
            _logBox.ReadOnly = true;
            _logBox.ScrollBars = ScrollBars.Vertical;
            _logBox.WordWrap = true;
            _logBox.BackColor = Color.FromArgb(250, 250, 250);
            _logBox.ForeColor = Color.FromArgb(31, 41, 55);
            _logBox.BorderStyle = BorderStyle.FixedSingle;
            _logBox.Font = new Font("Microsoft YaHei UI", 9F);
            _logBox.TabStop = false;

            panel.Controls.Add(_runTitleLabel);
            panel.Controls.Add(_statusLabel);
            panel.Controls.Add(_progress);
            panel.Controls.Add(_logBox);

            return panel;
        }

        private Panel BuildFooter()
        {
            Panel footer = new Panel();
            footer.Dock = DockStyle.Fill;
            footer.BackColor = Color.White;
            footer.Margin = Padding.Empty;

            TableLayoutPanel layout = new TableLayoutPanel();
            layout.Dock = DockStyle.Fill;
            layout.ColumnCount = 1;
            layout.RowCount = 2;
            layout.Margin = Padding.Empty;
            layout.Padding = Padding.Empty;
            layout.ColumnStyles.Add(
                new ColumnStyle(SizeType.Percent, 100F)
            );
            layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 1F));
            layout.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));

            Panel line = new Panel();
            line.Dock = DockStyle.Fill;
            line.BackColor = Color.FromArgb(229, 231, 235);
            line.Margin = Padding.Empty;

            Panel buttonsHost = new Panel();
            buttonsHost.Dock = DockStyle.Fill;
            buttonsHost.BackColor = Color.White;
            buttonsHost.Margin = Padding.Empty;

            _setupButtons = new FlowLayoutPanel();
            _setupButtons.Dock = DockStyle.Fill;
            _setupButtons.FlowDirection = FlowDirection.RightToLeft;
            _setupButtons.WrapContents = false;
            _setupButtons.BackColor = Color.White;
            _setupButtons.Padding = new Padding(24, 17, 24, 16);
            _setupButtons.Margin = Padding.Empty;

            _confirmButton = MakeButton("确认并启动", true);
            _exitSetupButton = MakeButton("退出", false);
            _confirmButton.Click += ConfirmButton_Click;
            _exitSetupButton.Click += ExitSetupButton_Click;
            _setupButtons.Controls.Add(_confirmButton);
            _setupButtons.Controls.Add(_exitSetupButton);

            _runButtons = new FlowLayoutPanel();
            _runButtons.Dock = DockStyle.Fill;
            _runButtons.FlowDirection = FlowDirection.RightToLeft;
            _runButtons.WrapContents = false;
            _runButtons.BackColor = Color.White;
            _runButtons.Padding = new Padding(24, 17, 24, 16);
            _runButtons.Margin = Padding.Empty;

            _stopButton = MakeButton("结束运行", true);
            _reconfigureButton = MakeButton("重新配置", false);
            _stopButton.Enabled = false;
            _reconfigureButton.Enabled = false;
            _stopButton.Click += StopButton_Click;
            _reconfigureButton.Click += ReconfigureButton_Click;
            _runButtons.Controls.Add(_stopButton);
            _runButtons.Controls.Add(_reconfigureButton);

            buttonsHost.Controls.Add(_setupButtons);
            buttonsHost.Controls.Add(_runButtons);

            layout.Controls.Add(line, 0, 0);
            layout.Controls.Add(buttonsHost, 0, 1);
            footer.Controls.Add(layout);

            return footer;
        }

        private Button MakeButton(string text, bool primary)
        {
            Button button = new Button();
            button.Text = text;
            button.AutoSize = false;
            button.Width = 132;
            button.Height = 36;
            button.Margin = new Padding(8, 0, 0, 0);
            button.FlatStyle = FlatStyle.Flat;
            button.UseVisualStyleBackColor = false;
            button.Font = new Font(
                "Microsoft YaHei UI",
                10F,
                FontStyle.Bold
            );
            button.Cursor = Cursors.Hand;

            if (primary)
            {
                button.BackColor = Color.FromArgb(17, 24, 39);
                button.ForeColor = Color.White;
                button.FlatAppearance.BorderSize = 0;
                button.FlatAppearance.MouseOverBackColor =
                    Color.FromArgb(55, 65, 81);
                button.FlatAppearance.MouseDownBackColor =
                    Color.FromArgb(31, 41, 55);
            }
            else
            {
                button.BackColor = Color.White;
                button.ForeColor = Color.FromArgb(17, 24, 39);
                button.FlatAppearance.BorderSize = 1;
                button.FlatAppearance.BorderColor =
                    Color.FromArgb(209, 213, 219);
                button.FlatAppearance.MouseOverBackColor =
                    Color.FromArgb(243, 244, 246);
                button.FlatAppearance.MouseDownBackColor =
                    Color.FromArgb(229, 231, 235);
            }

            return button;
        }

        private void AddTrayIcon()
        {
            ContextMenuStrip menu = new ContextMenuStrip();

            ToolStripMenuItem openItem = new ToolStripMenuItem("打开界面");
            openItem.Click += delegate
            {
                RestoreFromTray();
            };

            ToolStripMenuItem stopItem = new ToolStripMenuItem("结束运行");
            stopItem.Click += delegate
            {
                StopAndExit();
            };

            menu.Items.Add(openItem);
            menu.Items.Add(stopItem);

            _trayIcon = new NotifyIcon();
            _trayIcon.Icon = _trayGraphic;
            _trayIcon.Text = "AI 模拟面试";
            _trayIcon.ContextMenuStrip = menu;
            _trayIcon.Visible = false;
            _trayIcon.MouseClick += delegate(object sender, MouseEventArgs e)
            {
                if (e.Button == MouseButtons.Left)
                {
                    RestoreFromTray();
                }
            };
        }

        private void ShowSetupPanel(bool prefill)
        {
            _setupPanel.Visible = true;
            _runPanel.Visible = false;
            _setupButtons.Visible = true;
            _runButtons.Visible = false;
            this.AcceptButton = _confirmButton;

            if (prefill)
            {
                PrefillFieldsFromEnv();
            }

            this.ActiveControl = _apiBox;
        }

        private void ShowRunPanel()
        {
            _setupPanel.Visible = false;
            _runPanel.Visible = true;
            _setupButtons.Visible = false;
            _runButtons.Visible = true;
            this.AcceptButton = null;
        }

        private void PrefillFieldsFromEnv()
        {
            _apiBox.Text = "";
            _dbPasswordBox.Text = "";

            try
            {
                if (!File.Exists(_envPath))
                {
                    return;
                }

                string content = File.ReadAllText(_envPath);
                string key = GetEnvValue(content, "DEEPSEEK_API_KEY");

                if (!String.IsNullOrWhiteSpace(key) && key != "sk-xxxxxxxxxxxxxxxx")
                {
                    _apiBox.Text = key;
                }

                string dbUrl = GetEnvValue(content, "DATABASE_URL");
                string encodedPassword = ExtractDbPassword(dbUrl);

                if (encodedPassword != null && encodedPassword != "your_password")
                {
                    _dbPasswordBox.Text = Uri.UnescapeDataString(encodedPassword);
                }
            }
            catch
            {
            }
        }

        private async void LauncherForm_Shown(object sender, EventArgs e)
        {
            if (_configuredBefore)
            {
                await RunSelfCheckWorkflowAsync();
            }
        }

        private async void ConfirmButton_Click(object sender, EventArgs e)
        {
            if (_busy)
            {
                return;
            }

            string apiKey = _apiBox.Text.Trim();
            string dbPassword = _dbPasswordBox.Text;

            if (String.IsNullOrWhiteSpace(apiKey) || apiKey == "sk-xxxxxxxxxxxxxxxx")
            {
                MessageBox.Show(
                    this,
                    "请填写有效的 DeepSeek API Key。",
                    "AI 模拟面试启动器",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Information
                );
                _apiBox.Focus();
                return;
            }

            bool wasConfigured = _configuredBefore;

            try
            {
                _busy = true;
                WriteEnvFile(apiKey, dbPassword);
                _apiBox.Text = "";
                _dbPasswordBox.Text = "";
                _configuredBefore = true;
                AppendLog("已生成 .env.local。");
                ShowRunPanel();

                if (wasConfigured)
                {
                    await RunSelfCheckWorkflowAsync();
                }
                else
                {
                    await RunFullSetupAsync();
                }
            }
            catch (Exception error)
            {
                _busy = false;
                SetIdleError("写入配置失败。");
                AppendLog("写入配置失败：" + error.Message);

                MessageBox.Show(
                    this,
                    "写入配置失败：" + error.Message,
                    "AI 模拟面试启动器",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error
                );
            }
        }

        private void ExitSetupButton_Click(object sender, EventArgs e)
        {
            _exiting = true;
            Close();
        }

        private void ReconfigureButton_Click(object sender, EventArgs e)
        {
            if (_busy || _devRunning)
            {
                return;
            }

            ShowSetupPanel(true);
        }

        private void StopButton_Click(object sender, EventArgs e)
        {
            StopAndExit();
        }

        private void StopAndExit()
        {
            _exiting = true;
            _allowClose = true;
            _trayIcon.Visible = false;
            KillProcessTree(_devProcess);
            KillProcessTree(_activeSetupProcess);
            Close();
        }

        private async Task RunFullSetupAsync()
        {
            try
            {
                SetBusy("正在安装项目依赖...");

                if (!await RunSetupCommandOrErrorAsync("npm install", "依赖安装失败"))
                {
                    return;
                }

                if (_exiting)
                {
                    return;
                }

                SetBusy("正在初始化数据库...");

                if (!await RunSetupCommandOrErrorAsync("npm run db:init", "数据库初始化失败"))
                {
                    return;
                }

                if (_exiting)
                {
                    return;
                }

                SetBusy("正在导入题库...");

                if (!await RunSetupCommandOrErrorAsync("npm run db:seed-questions", "题库导入失败"))
                {
                    return;
                }

                if (_exiting)
                {
                    return;
                }

                SetBusy("正在验证运行环境...");
                int checkCode = await RunSelfCheckAsync();

                if (_exiting)
                {
                    return;
                }

                if (checkCode != 0)
                {
                    SetIdleError("环境验证未通过（返回码 " + checkCode + "）。");
                    return;
                }

                AppendLog("环境验证通过。");
                await StartDevAsync();
            }
            catch (Exception error)
            {
                HandleUnexpected(error);
            }
        }

        private async Task RunSelfCheckWorkflowAsync()
        {
            try
            {
                SetBusy("正在检查项目依赖...");

                bool dependenciesReady =
                    File.Exists(Path.Combine(_root, "node_modules", "mysql2", "package.json")) &&
                    File.Exists(Path.Combine(_root, "node_modules", "next", "package.json"));

                if (!dependenciesReady)
                {
                    AppendLog("未检测到完整项目依赖，开始安装。");
                    SetBusy("正在安装项目依赖...");

                    if (!await RunSetupCommandOrErrorAsync("npm install", "依赖安装失败"))
                    {
                        return;
                    }
                }
                else
                {
                    AppendLog("检测到项目依赖，跳过 npm install。");
                }

                if (_exiting)
                {
                    return;
                }

                SetBusy("正在自检数据库与题库...");
                int checkCode = await RunSelfCheckAsync();

                if (_exiting)
                {
                    return;
                }

                for (int attempt = 0; attempt < 3; attempt++)
                {
                    if (checkCode == 0)
                    {
                        break;
                    }

                    if (checkCode == 2)
                    {
                        SetIdleError("自检发现配置或数据库连接错误，请重新配置。");
                        return;
                    }

                    if (checkCode == 10)
                    {
                        AppendLog("自检提示：需要初始化数据库。");
                        SetBusy("正在初始化数据库...");

                        if (!await RunSetupCommandOrErrorAsync("npm run db:init", "数据库初始化失败"))
                        {
                            return;
                        }
                    }
                    else if (checkCode == 11)
                    {
                        AppendLog("自检提示：需要导入题库。");
                        SetBusy("正在导入题库...");

                        if (!await RunSetupCommandOrErrorAsync("npm run db:seed-questions", "题库导入失败"))
                        {
                            return;
                        }
                    }
                    else
                    {
                        SetIdleError("自检未通过（返回码 " + checkCode + "）。");
                        return;
                    }

                    if (_exiting)
                    {
                        return;
                    }

                    SetBusy("正在重新自检...");
                    checkCode = await RunSelfCheckAsync();

                    if (_exiting)
                    {
                        return;
                    }
                }

                if (checkCode != 0)
                {
                    SetIdleError("自检未通过（返回码 " + checkCode + "），请查看日志。");
                    return;
                }

                AppendLog("自检通过，准备启动网站。");
                await StartDevAsync();
            }
            catch (Exception error)
            {
                HandleUnexpected(error);
            }
        }

        private async Task<int> RunSelfCheckAsync()
        {
            return await RunSetupCommandAsync(
                "node --env-file=.env.local launcher\\check-setup.cjs"
            );
        }

        private async Task<bool> RunSetupCommandOrErrorAsync(
            string command,
            string failureLabel
        )
        {
            int code = await RunSetupCommandAsync(command);

            if (_exiting)
            {
                return false;
            }

            if (code == 0)
            {
                return true;
            }

            SetIdleError(failureLabel + "（退出码 " + code + "）。");
            AppendLog(failureLabel + "（退出码 " + code + "），请查看日志。");
            return false;
        }

        private async Task<int> RunSetupCommandAsync(string command)
        {
            if (_exiting)
            {
                return -1;
            }

            AppendLog("> " + command);
            Process process = null;
            int exitCode = -1;

            try
            {
                process = new Process();
                process.StartInfo = BuildProcessStartInfo(command);
                process.OutputDataReceived += CommandOutput;
                process.ErrorDataReceived += CommandOutput;
                process.Start();

                _activeSetupProcess = process;

                process.BeginOutputReadLine();
                process.BeginErrorReadLine();

                await Task.Run(
                    delegate
                    {
                        process.WaitForExit();
                    }
                );

                if (!_exiting)
                {
                    exitCode = process.ExitCode;
                }
            }
            catch (Exception error)
            {
                AppendLog("命令启动失败：" + error.Message);
                exitCode = -1;
            }
            finally
            {
                if (ReferenceEquals(_activeSetupProcess, process))
                {
                    _activeSetupProcess = null;
                }

                if (process != null)
                {
                    try
                    {
                        if (!process.HasExited)
                        {
                            KillProcessTree(process);
                        }
                    }
                    catch
                    {
                    }

                    try
                    {
                        process.Dispose();
                    }
                    catch
                    {
                    }
                }
            }

            return exitCode;
        }

        private void CommandOutput(object sender, DataReceivedEventArgs e)
        {
            if (!String.IsNullOrEmpty(e.Data))
            {
                AppendLog(e.Data);
            }
        }

        private ProcessStartInfo BuildProcessStartInfo(string command)
        {
            ProcessStartInfo information = new ProcessStartInfo();
            information.FileName = "cmd.exe";
            information.Arguments = "/d /c " + command;
            information.WorkingDirectory = _root;
            information.UseShellExecute = false;
            information.CreateNoWindow = true;
            information.RedirectStandardOutput = true;
            information.RedirectStandardError = true;
            information.RedirectStandardInput = false;
            information.StandardOutputEncoding = Encoding.UTF8;
            information.StandardErrorEncoding = Encoding.UTF8;
            information.WindowStyle = ProcessWindowStyle.Hidden;
            information.EnvironmentVariables["NO_COLOR"] = "1";
            information.EnvironmentVariables["FORCE_COLOR"] = "0";
            information.EnvironmentVariables["NODE_NO_WARNINGS"] = "1";
            return information;
        }

        private async Task StartDevAsync()
        {
            if (_exiting)
            {
                return;
            }

            if (IsPortInUse(_port))
            {
                SetIdleError("端口 " + _port + " 已被占用。");
                AppendLog("端口 " + _port + " 已被占用，请关闭占用该端口的程序后重试。");

                MessageBox.Show(
                    this,
                    "端口 " + _port + " 已被占用。请关闭占用该端口的程序后重试。",
                    "AI 模拟面试启动器",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Warning
                );
                return;
            }

            SetBusy("正在启动网站...");
            Process process = null;

            try
            {
                string command = "npm run dev -- -p " + _port;
                AppendLog("> " + command);
                process = new Process();
                process.StartInfo = BuildProcessStartInfo(command);
                process.OutputDataReceived += CommandOutput;
                process.ErrorDataReceived += CommandOutput;
                process.Start();

                _devProcess = process;
                _devExitHandled = false;
                _devRunning = true;
                _stopButton.Enabled = true;
                _reconfigureButton.Enabled = false;

                process.EnableRaisingEvents = true;
                process.Exited += DevProcessExited;
                process.BeginOutputReadLine();
                process.BeginErrorReadLine();
            }
            catch (Exception error)
            {
                AppendLog("启动网站进程失败：" + error.Message);
                _devProcess = null;
                _devRunning = false;
                SetIdleError("无法启动网站进程。");

                MessageBox.Show(
                    this,
                    "无法启动网站进程：" + error.Message,
                    "AI 模拟面试启动器",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error
                );
                return;
            }

            if (process.HasExited)
            {
                HandleDevExited(process);
                return;
            }

            bool ready = await WaitForHttpReadyAsync(process, 120);

            if (_exiting)
            {
                return;
            }

            if (!ready)
            {
                if (process.HasExited)
                {
                    HandleDevExited(process);
                    return;
                }

                AppendLog("等待网站响应超时，正在结束网站进程。");
                KillProcessTree(process);
                _devRunning = false;
                _devProcess = null;
                SetIdleError("网站启动超时（端口 " + _port + "）。");
                return;
            }

            _busy = false;
            _progress.Visible = false;
            _statusLabel.Text = "网站运行中：" + GetUrl();
            _statusLabel.ForeColor = Color.FromArgb(22, 163, 74);
            _stopButton.Enabled = true;
            _reconfigureButton.Enabled = false;
            AppendLog("网站已启动：" + GetUrl());

            if (!_noBrowser)
            {
                try
                {
                    ProcessStartInfo browser = new ProcessStartInfo(GetUrl());
                    browser.UseShellExecute = true;
                    Process.Start(browser);
                }
                catch (Exception error)
                {
                    AppendLog("无法自动打开浏览器：" + error.Message);
                }
            }
        }

        private async Task<bool> WaitForHttpReadyAsync(Process process, int seconds)
        {
            DateTime deadline = DateTime.UtcNow.AddSeconds(seconds);

            while (DateTime.UtcNow < deadline)
            {
                if (_exiting || process.HasExited)
                {
                    return false;
                }

                if (IsHttpReady())
                {
                    return true;
                }

                await Task.Delay(500);
            }

            return false;
        }

        private bool IsHttpReady()
        {
            try
            {
                HttpWebRequest request =
                    (HttpWebRequest)WebRequest.Create(
                        "http://127.0.0.1:" + _port + "/"
                    );
                request.Method = "GET";
                request.Timeout = 1000;
                request.ReadWriteTimeout = 1000;
                request.Proxy = null;
                request.KeepAlive = false;
                request.UserAgent = "AIInterviewLauncher";

                using (HttpWebResponse response = (HttpWebResponse)request.GetResponse())
                {
                    return (int)response.StatusCode == 200;
                }
            }
            catch
            {
                return false;
            }
        }

        private bool IsPortInUse(int port)
        {
            try
            {
                IPGlobalProperties properties =
                    IPGlobalProperties.GetIPGlobalProperties();
                IPEndPoint[] listeners = properties.GetActiveTcpListeners();

                for (int i = 0; i < listeners.Length; i++)
                {
                    if (listeners[i].Port == port)
                    {
                        return true;
                    }
                }
            }
            catch
            {
            }

            return false;
        }

        private void DevProcessExited(object sender, EventArgs e)
        {
            Process process = sender as Process;

            if (process == null)
            {
                return;
            }

            try
            {
                if (!IsHandleCreated || IsDisposed)
                {
                    return;
                }

                BeginInvoke(
                    new Action(
                        delegate
                        {
                            HandleDevExited(process);
                        }
                    )
                );
            }
            catch
            {
            }
        }

        private void HandleDevExited(Process process)
        {
            if (!ReferenceEquals(process, _devProcess))
            {
                return;
            }

            if (_devExitHandled || _exiting)
            {
                return;
            }

            _devExitHandled = true;
            _devRunning = false;
            _busy = false;
            _progress.Visible = false;
            _trayIcon.Visible = false;
            _statusLabel.Text = "网站已停止";
            _statusLabel.ForeColor = Color.FromArgb(185, 28, 28);
            _stopButton.Enabled = false;
            _reconfigureButton.Enabled = File.Exists(_envPath);
            AppendLog("网站进程已退出。");

            if (!Visible)
            {
                RestoreFromTray();
            }
        }

        private void SetBusy(string statusText)
        {
            _busy = true;
            _progress.Visible = true;
            _progress.Style = ProgressBarStyle.Marquee;
            _statusLabel.Text = statusText;
            _statusLabel.ForeColor = Color.FromArgb(37, 99, 235);
            _reconfigureButton.Enabled = false;
            _stopButton.Enabled = _devRunning;
        }

        private void SetIdleError(string statusText)
        {
            _busy = false;
            _progress.Visible = false;
            _statusLabel.Text = statusText;
            _statusLabel.ForeColor = Color.FromArgb(185, 28, 28);
            _stopButton.Enabled = _devRunning;
            _reconfigureButton.Enabled = File.Exists(_envPath);
        }

        private void HandleUnexpected(Exception error)
        {
            _busy = false;
            _progress.Visible = false;
            _statusLabel.Text = "启动过程中发生错误。";
            _statusLabel.ForeColor = Color.FromArgb(185, 28, 28);
            _stopButton.Enabled = _devRunning;
            _reconfigureButton.Enabled = File.Exists(_envPath);
            AppendLog("发生异常：" + error.Message);
        }

        private void AppendLog(string line)
        {
            if (line == null)
            {
                return;
            }

            if (_logBox != null && _logBox.InvokeRequired)
            {
                try
                {
                    if (IsHandleCreated && !IsDisposed)
                    {
                        BeginInvoke(
                            new Action<string>(
                                delegate(string value)
                                {
                                    AppendLog(value);
                                }
                            ),
                            line
                        );
                    }
                }
                catch
                {
                }

                return;
            }

            if (_logBox == null || _logBox.IsDisposed)
            {
                return;
            }

            try
            {
                string stamp = DateTime.Now.ToString("HH:mm:ss");
                _logBox.AppendText("[" + stamp + "] " + line + Environment.NewLine);

                if (_logBox.TextLength > 200000)
                {
                    _logBox.Text = _logBox.Text.Substring(_logBox.TextLength - 100000);
                }

                _logBox.SelectionStart = _logBox.TextLength;
                _logBox.ScrollToCaret();
            }
            catch
            {
            }

            if (!String.IsNullOrEmpty(_logFile))
            {
                try
                {
                    lock (_logFileLock)
                    {
                        File.AppendAllText(
                            _logFile,
                            "[" + DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss") + "] " +
                                line +
                                Environment.NewLine,
                            Encoding.UTF8
                        );
                    }
                }
                catch
                {
                }
            }
        }

        private static void KillProcessTree(Process process)
        {
            if (process == null)
            {
                return;
            }

            try
            {
                if (!process.HasExited)
                {
                    ProcessStartInfo information = new ProcessStartInfo();
                    information.FileName = "taskkill.exe";
                    information.Arguments = "/PID " + process.Id + " /T /F";
                    information.UseShellExecute = false;
                    information.CreateNoWindow = true;
                    information.WindowStyle = ProcessWindowStyle.Hidden;

                    using (Process killer = Process.Start(information))
                    {
                        if (killer != null)
                        {
                            killer.WaitForExit(5000);
                        }
                    }
                }
            }
            catch
            {
            }

            try
            {
                if (process != null && !process.HasExited)
                {
                    process.Kill();
                }
            }
            catch
            {
            }
        }

        private void HideToTray()
        {
            if (!_devRunning)
            {
                return;
            }

            Hide();
            _trayIcon.Text = "AI 模拟面试（运行中）";
            _trayIcon.Visible = true;

            try
            {
                _trayIcon.ShowBalloonTip(
                    2000,
                    "AI 模拟面试",
                    "程序已最小化到托盘，点击图标可恢复。",
                    ToolTipIcon.Info
                );
            }
            catch
            {
            }
        }

        private void RestoreFromTray()
        {
            try
            {
                _trayIcon.Visible = false;

                if (!Visible)
                {
                    Show();
                }

                WindowState = FormWindowState.Normal;
                Activate();
                BringToFront();
            }
            catch
            {
            }
        }

        private void LauncherForm_FormClosing(
            object sender,
            FormClosingEventArgs e
        )
        {
            if (
                e.CloseReason == CloseReason.UserClosing &&
                !_allowClose &&
                _devRunning
            )
            {
                e.Cancel = true;
                HideToTray();
                return;
            }

            _exiting = true;
            _trayIcon.Visible = false;
            KillProcessTree(_devProcess);
            KillProcessTree(_activeSetupProcess);
        }

        protected override void OnFormClosed(FormClosedEventArgs e)
        {
            _trayIcon.Visible = false;
            _trayIcon.Dispose();
            base.OnFormClosed(e);
        }

        private string GetUrl()
        {
            return "http://localhost:" + _port;
        }

        private bool IsConfigured()
        {
            try
            {
                if (!File.Exists(_envPath))
                {
                    return false;
                }

                string content = File.ReadAllText(_envPath);
                string key = GetEnvValue(content, "DEEPSEEK_API_KEY");
                string dbUrl = GetEnvValue(content, "DATABASE_URL");

                if (String.IsNullOrWhiteSpace(key) || key.Trim() == "sk-xxxxxxxxxxxxxxxx")
                {
                    return false;
                }

                if (String.IsNullOrWhiteSpace(dbUrl))
                {
                    return false;
                }

                if (!dbUrl.StartsWith("mysql://", StringComparison.OrdinalIgnoreCase))
                {
                    return false;
                }

                if (dbUrl.IndexOf("your_password", StringComparison.Ordinal) >= 0)
                {
                    return false;
                }

                return true;
            }
            catch
            {
                return false;
            }
        }

        private void WriteEnvFile(string apiKey, string dbPassword)
        {
            string baseText;

            if (File.Exists(_envPath))
            {
                baseText = File.ReadAllText(_envPath);

                if (String.IsNullOrWhiteSpace(GetEnvValue(baseText, "DATABASE_URL")))
                {
                    baseText = File.ReadAllText(_examplePath);
                }
            }
            else
            {
                baseText = File.ReadAllText(_examplePath);
            }

            string normalized = baseText.Replace("\r\n", "\n").Replace("\r", "\n");
            string[] lines = normalized.Split('\n');
            bool keySet = false;
            bool urlSet = false;

            for (int i = 0; i < lines.Length; i++)
            {
                string line = lines[i];

                if (line.StartsWith("DEEPSEEK_API_KEY=", StringComparison.Ordinal))
                {
                    lines[i] = "DEEPSEEK_API_KEY=" + apiKey;
                    keySet = true;
                }
                else if (line.StartsWith("DATABASE_URL=", StringComparison.Ordinal))
                {
                    string url = line.Substring("DATABASE_URL=".Length);
                    lines[i] = "DATABASE_URL=" + ReplaceDbPassword(url, dbPassword);
                    urlSet = true;
                }
            }

            if (!keySet)
            {
                Array.Resize(ref lines, lines.Length + 1);
                lines[lines.Length - 1] = "DEEPSEEK_API_KEY=" + apiKey;
            }

            if (!urlSet)
            {
                throw new InvalidOperationException(
                    "无法在 .env.example 中找到 DATABASE_URL 行。"
                );
            }

            string result = String.Join("\r\n", lines);

            if (!result.EndsWith("\r\n"))
            {
                result += "\r\n";
            }

            File.WriteAllText(_envPath, result, new UTF8Encoding(false));
        }

        private static string GetEnvValue(string content, string key)
        {
            if (content == null)
            {
                return null;
            }

            string[] lines = content
                .Replace("\r\n", "\n")
                .Replace("\r", "\n")
                .Split('\n');

            for (int i = 0; i < lines.Length; i++)
            {
                string line = lines[i].TrimStart('\uFEFF');

                if (line.StartsWith(key + "=", StringComparison.Ordinal))
                {
                    string value = line.Substring(key.Length + 1).Trim();

                    if (
                        value.Length >= 2 &&
                        (
                            (value[0] == '"' && value[value.Length - 1] == '"') ||
                            (value[0] == '\'' && value[value.Length - 1] == '\'')
                        )
                    )
                    {
                        value = value.Substring(1, value.Length - 2);
                    }

                    return value;
                }
            }

            return null;
        }

        private static string ExtractDbPassword(string url)
        {
            if (String.IsNullOrWhiteSpace(url))
            {
                return null;
            }

            int schemeEnd = url.IndexOf("://", StringComparison.Ordinal);

            if (schemeEnd < 0)
            {
                return null;
            }

            int authorityStart = schemeEnd + 3;
            int at = url.LastIndexOf('@');

            if (at <= authorityStart)
            {
                return null;
            }

            int colon = url.IndexOf(':', authorityStart);

            if (colon < 0 || colon >= at)
            {
                return null;
            }

            return url.Substring(colon + 1, at - colon - 1);
        }

        private static string ReplaceDbPassword(string url, string password)
        {
            if (String.IsNullOrWhiteSpace(url))
            {
                throw new InvalidOperationException(
                    "DATABASE_URL 为空。"
                );
            }

            int schemeEnd = url.IndexOf("://", StringComparison.Ordinal);

            if (schemeEnd < 0)
            {
                throw new InvalidOperationException(
                    "DATABASE_URL 不是有效的 URL。"
                );
            }

            int authorityStart = schemeEnd + 3;
            int at = url.LastIndexOf('@');

            if (at <= authorityStart)
            {
                throw new InvalidOperationException(
                    "DATABASE_URL 缺少用户名或主机。"
                );
            }

            int colon = url.IndexOf(':', authorityStart);

            if (colon < 0 || colon >= at)
            {
                throw new InvalidOperationException(
                    "DATABASE_URL 中缺少用户密码分隔符。"
                );
            }

            string encoded = Uri.EscapeDataString(password ?? "");
            return url.Substring(0, colon + 1) + encoded + url.Substring(at);
        }
    }
}
