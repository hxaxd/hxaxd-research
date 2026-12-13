using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net.Http;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Win32;

static class Tray
{
    const string Name = "hxaxd-research";
    const string RunKey = @"Software\Microsoft\Windows\CurrentVersion\Run";
    static readonly string Root = AppDomain.CurrentDomain.BaseDirectory;
    static readonly string Port = Environment.GetEnvironmentVariable("HXAXD_RESEARCH_PORT") ?? "8642";
    static readonly string Url = "http://127.0.0.1:" + Port + "/";
    static readonly bool Chinese = System.Globalization.CultureInfo.CurrentUICulture.TwoLetterISOLanguageName == "zh";
    static Process server;
    static bool opening;

    static string Label(string zh, string en) { return Chinese ? zh : en; }

    static void Start()
    {
        var info = new ProcessStartInfo(Path.Combine(Root, "node.exe"),
            @"node_modules\next\dist\bin\next start --hostname 127.0.0.1 --port " + int.Parse(Port));
        info.WorkingDirectory = Root;
        info.UseShellExecute = false;
        info.CreateNoWindow = true;
        info.EnvironmentVariables["PATH"] = Root + ";" + info.EnvironmentVariables["PATH"];
        info.EnvironmentVariables["NEXT_TELEMETRY_DISABLED"] = "1";
        server = Process.Start(info);
    }

    static void Stop()
    {
        if (!server.HasExited)
        {
            server.Kill();
            server.WaitForExit();
        }
        server.Dispose();
    }

    static async Task Open()
    {
        if (opening) return;
        opening = true;
        try
        {
            using (var http = new HttpClient(new HttpClientHandler { UseProxy = false, AllowAutoRedirect = false }))
            {
                http.Timeout = TimeSpan.FromSeconds(20);
                for (var i = 0; i < 60 && !server.HasExited; i++)
                {
                    try
                    {
                        var html = await http.GetStringAsync(Url);
                        if (!server.HasExited && html.Contains(File.ReadAllText(Path.Combine(Root, ".next", "BUILD_ID")).Trim()))
                        {
                            Process.Start(new ProcessStartInfo(Url) { UseShellExecute = true });
                            return;
                        }
                        break;
                    }
                    catch (HttpRequestException) { }
                    catch (TaskCanceledException) { break; }
                    await Task.Delay(250);
                }
            }
            MessageBox.Show(Label("工作台启动失败，请检查端口是否被占用。", "Could not start the workbench. Check the port.") + "\n" + Url,
                Name, MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
        finally { opening = false; }
    }

    [STAThread]
    static void Main(string[] args)
    {
        bool first;
        using (var mutex = new Mutex(false, Name, out first))
        using (var show = new EventWaitHandle(false, EventResetMode.AutoReset, Name + "-open"))
        {
            bool background = Array.IndexOf(args, "--background") >= 0;
            if (!first)
            {
                if (!background) show.Set();
                return;
            }

            Application.EnableVisualStyles();
            using (var menu = new ContextMenuStrip())
            using (var icon = new NotifyIcon())
            using (var timer = new System.Windows.Forms.Timer { Interval = 400 })
            using (var run = Registry.CurrentUser.CreateSubKey(RunKey))
            {
                Start();
                menu.Items.Add(Label("打开工作台", "Open workbench"), null, (s, e) => show.Set());
                var startup = new ToolStripMenuItem(Label("登录时启动", "Start at sign-in"));
                startup.Checked = run.GetValue(Name) != null;
                startup.CheckOnClick = true;
                startup.Click += (s, e) => {
                    if (startup.Checked) run.SetValue(Name, "\"" + Application.ExecutablePath + "\" --background");
                    else run.DeleteValue(Name, false);
                };
                menu.Items.Add(startup);
                menu.Items.Add(Label("打开数据目录", "Show local files"), null, (s, e) =>
                    Process.Start("explorer.exe", "\"" + Path.Combine(Root, ".runtime") + "\""));
                menu.Items.Add(new ToolStripSeparator());
                menu.Items.Add(Label("退出工作台", "Quit workbench"), null, (s, e) => Application.ExitThread());
                icon.Text = Name;
                icon.Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
                icon.ContextMenuStrip = menu;
                icon.DoubleClick += (s, e) => show.Set();
                icon.Visible = true;
                timer.Tick += async (s, e) => {
                    if (show.WaitOne(0))
                    {
                        if (server.HasExited) { server.Dispose(); Start(); }
                        await Open();
                    }
                    icon.Text = server.HasExited ? Label("工作台已停止，双击重试", "Workbench stopped. Double-click to retry.") : Name;
                };
                if (!background) show.Set();
                timer.Start();
                try { Application.Run(); }
                finally { icon.Visible = false; Stop(); }
            }
        }
    }
}
