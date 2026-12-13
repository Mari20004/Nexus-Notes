using System;
using System.IO;
using System.IO.Compression;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Drawing;
using System.Diagnostics;
using System.Threading;
using System.Reflection;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Windows.Forms;

[assembly: AssemblyTitle("Nexus Notes")]
[assembly: AssemblyProduct("Nexus Notes")]

[ComVisible(true), Guid("4E8A3389-C9D8-4BD2-B6B5-124FEE6CC14D"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IEnvironmentReady {
    [PreserveSig] int Invoke(int hr, IntPtr env);
}
[ComVisible(true), Guid("6C4819F3-C9B7-4260-8127-C9F5BDE7F68C"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IControllerReady {
    [PreserveSig] int Invoke(int hr, IntPtr controller);
}
[ComVisible(true), Guid("49511172-CC67-4BCA-9923-137112F4C4CC"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IScriptReady {
    [PreserveSig] int Invoke(int hr, [MarshalAs(UnmanagedType.LPWStr)] string result);
}

public class Assets {
    readonly Dictionary<string,byte[]> assets = new Dictionary<string,byte[]>();
    readonly TcpListener server;
    public readonly string Origin;
    public Assets(int port) {
        using (var stream = Assembly.GetExecutingAssembly().GetManifestResourceStream("site"))
        using (var zip = new ZipArchive(stream,ZipArchiveMode.Read)) {
            foreach (var e in zip.Entries) {
                using (var input=e.Open())
                using (var buffer=new MemoryStream()) {
                    input.CopyTo(buffer);
                    assets["/"+e.FullName.Replace('\\','/')]=buffer.ToArray();
                }
            }
        }
        Origin="http://127.0.0.1:"+port;
        server=new TcpListener(IPAddress.Loopback,port);
        server.ExclusiveAddressUse=true;
        server.Start();
        var thread=new Thread(Listen);
        thread.IsBackground=true;
        thread.Start();
    }
    void Listen() {
        try {
            while(true) {
                var socket=server.AcceptTcpClient();
                ThreadPool.QueueUserWorkItem(_=>Serve(socket));
            }
        } catch(SocketException) {} catch(ObjectDisposedException) {}
    }
    void Serve(TcpClient client) {
        using(client) try {
            client.ReceiveTimeout=4000;
            client.SendTimeout=10000;
            var stream=client.GetStream();
            var reader=new StreamReader(stream,Encoding.ASCII);
            var first=reader.ReadLine();
            if(first==null||!first.StartsWith("GET /"))return;
            if(Origin.EndsWith("46314"))System.Diagnostics.Trace.WriteLine(first);var key=first.Split(' ')[1].Split('?')[0];
            bool host=false;
            for(int i=0;i<80;i++) {
                var line=reader.ReadLine();
                if(String.IsNullOrEmpty(line))break;
                if(String.Equals(line,"Host: "+Origin.Substring(7),StringComparison.OrdinalIgnoreCase))host=true;
            }
            if(!host)return;
            if(key=="/")key="/index.html";
            byte[] body;
            bool found=assets.TryGetValue(key,out body);
            if(!found)body=new byte[0];
            string type;
            switch(Path.GetExtension(key)){
                case ".html":type="text/html; charset=utf-8";break;
                case ".js":type="text/javascript; charset=utf-8";break;
                case ".css":type="text/css; charset=utf-8";break;
                case ".svg":type="image/svg+xml";break;
                case ".png":type="image/png";break;
                case ".webmanifest":type="application/manifest+json";break;
                default:type="application/octet-stream";break;
            }
            var headers=Encoding.ASCII.GetBytes("HTTP/1.1 "+(found?"200 OK":"404 Not Found")+"\r\nConnection: close\r\nContent-Type: "+type+"\r\nCache-Control: no-store\r\nX-Frame-Options: SAMEORIGIN\r\nContent-Length: "+body.Length+"\r\n\r\n");
            stream.Write(headers,0,headers.Length);
            stream.Write(body,0,body.Length);
        } catch(IOException) {} catch(SocketException) {} catch(ArgumentException) {}
    }
    public void Stop(){server.Stop();}
}

[ComVisible(true),ClassInterface(ClassInterfaceType.None)]
public sealed class Nexus : Form,IEnvironmentReady,IControllerReady,IScriptReady {
    [DllImport("kernel32.dll",CharSet=CharSet.Unicode,SetLastError=true)]
    static extern IntPtr LoadLibrary(string file);
    [DllImport("WebView2Loader.dll",CharSet=CharSet.Unicode,ExactSpelling=true)]
    static extern int CreateCoreWebView2EnvironmentWithOptions(string browser,string profile,IntPtr options,IEnvironmentReady ready);
    [DllImport("dwmapi.dll")]
    static extern int DwmSetWindowAttribute(IntPtr handle,int attribute,ref int value,int size);

    [DllImport("dwmapi.dll")]
    static extern int DwmGetWindowAttribute(IntPtr handle,int attribute,out int value,int size);

    bool customFrame;
    float scale=1;
    int Px(int units){return (int)Math.Round(units*scale);}
    int TitleHeight {get{return Px(34);}}
    int Grip {get{return Px(4);}}
    Font captionFont;
    Font symbolFont;
    void LayoutCaption(){
        if(!customFrame||Controls.Count!=3)return;
        int margin=WindowState==FormWindowState.Maximized?0:Grip;
        int width=Px(46);
        for(int i=0;i<3;i++){
            var button=Controls[i];
            button.Bounds=new Rectangle(ClientSize.Width-margin-(i+1)*width,margin,width,TitleHeight-margin-1);
            button.Font=symbolFont;
            button.Padding=new Padding(0,0,0,margin);
        }
    }
    void SetCaptionScale(float factor){
        var oldCaption=captionFont;
        var oldSymbol=symbolFont;
        scale=factor;
        captionFont=new Font("Segoe UI",Px(12),FontStyle.Regular,GraphicsUnit.Pixel);
        symbolFont=new Font("Segoe MDL2 Assets",Px(10),FontStyle.Regular,GraphicsUnit.Pixel);
        LayoutCaption();
        if(oldCaption!=null)oldCaption.Dispose();
        if(oldSymbol!=null)oldSymbol.Dispose();
    }
    Button maximize;
    void ToggleWindow(){
        if(WindowState==FormWindowState.Maximized)WindowState=FormWindowState.Normal;
        else{
            MaximizedBounds=Screen.FromHandle(Handle).WorkingArea;
            WindowState=FormWindowState.Maximized;
        }
    }
    Button CaptionButton(string glyph,string label,int offset,Action action){
        var button=new Button {
            Text=glyph,AccessibleName=label,TabStop=false,FlatStyle=FlatStyle.Flat,
            BackColor=BackColor,ForeColor=Color.WhiteSmoke,Font=symbolFont,
            Size=new Size(Px(46),TitleHeight-Grip),Location=new Point(ClientSize.Width-Grip-offset*Px(46),Grip),
            Anchor=AnchorStyles.Top|AnchorStyles.Right
        };
        button.FlatAppearance.BorderSize=0;
        button.FlatAppearance.MouseOverBackColor=offset==1?Color.FromArgb(190,44,55):Color.FromArgb(52,52,64);
        button.Click+=(sender,e)=>action();
        Controls.Add(button);
        return button;
    }
    void UseDarkFrame(){
        using(var surface=CreateGraphics())SetCaptionScale(surface.DpiX/96f);
        customFrame=true;
        FormBorderStyle=FormBorderStyle.None;
        DoubleBuffered=true;
        CaptionButton("\uE8BB","Закрыть",1,Close);
        maximize=CaptionButton("\uE922","Развернуть",2,ToggleWindow);
        CaptionButton("\uE921","Свернуть",3,()=>WindowState=FormWindowState.Minimized);
        LayoutCaption();
    }
    protected override void OnPaint(PaintEventArgs e){
        base.OnPaint(e);
        if(!customFrame)return;
        var g=e.Graphics;
        using(var line=new Pen(Color.FromArgb(49,49,60))){
            g.DrawRectangle(line,0,0,ClientSize.Width-1,ClientSize.Height-1);
            g.DrawLine(line,0,TitleHeight-1,ClientSize.Width,TitleHeight-1);
        }
        if(Icon!=null)g.DrawIcon(Icon,new Rectangle(Px(11),(TitleHeight-Px(16))/2,Px(16),Px(16)));
        var bounds=new Rectangle(Px(34),0,Math.Max(1,ClientSize.Width-Px(182)),TitleHeight-1);
        TextRenderer.DrawText(g,Text,captionFont,bounds,Color.WhiteSmoke,
            TextFormatFlags.VerticalCenter|TextFormatFlags.SingleLine|TextFormatFlags.EndEllipsis|TextFormatFlags.NoPadding);
    }
    protected override void WndProc(ref Message m){
        if(customFrame&&m.Msg==0x02E0){
            SetCaptionScale((m.WParam.ToInt32()&65535)/96f);
            var r=(BoundsRect)Marshal.PtrToStructure(m.LParam,typeof(BoundsRect));
            Bounds=Rectangle.FromLTRB(r.left,r.top,r.right,r.bottom);
            ResizeView();
            return;
        }
        if(customFrame&&m.Msg==0x84){
            int xy=unchecked((int)m.LParam.ToInt64());
            var pt=PointToClient(new Point((short)xy,(short)(xy>>16)));
            bool left=pt.X<Grip,right=pt.X>=ClientSize.Width-Grip;
            bool top=pt.Y<Grip,bottom=pt.Y>=ClientSize.Height-Grip;
            int hit=pt.Y<TitleHeight?2:1;
            if(WindowState==FormWindowState.Normal){
                if(top)hit=left?13:right?14:12;
                else if(bottom)hit=left?16:right?17:15;
                else if(left)hit=10;
                else if(right)hit=11;
            }
            m.Result=new IntPtr(hit);
            return;
        }
        if(customFrame&&m.Msg==0xA3&&m.WParam.ToInt32()==2){ToggleWindow();return;}
        base.WndProc(ref m);
    }
    protected override void OnHandleCreated(EventArgs e) {
        base.OnHandleCreated(e);
        int dark=1, caption=0x001E1818, border=0x003C3131, text=0x00F4EDEE;
        if(DwmSetWindowAttribute(Handle,20,ref dark,4)!=0)
            DwmSetWindowAttribute(Handle,19,ref dark,4);
        if(customFrame)return;
        DwmSetWindowAttribute(Handle,34,ref border,4);
        DwmSetWindowAttribute(Handle,35,ref caption,4);
        DwmSetWindowAttribute(Handle,36,ref text,4);
    }
    [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
    [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr context);
    static void EnableDpi(){
        try{if(SetProcessDpiAwarenessContext(new IntPtr(-4)))return;}
        catch(EntryPointNotFoundException){}
        SetProcessDPIAware();
    }
    [StructLayout(LayoutKind.Sequential)] struct BoundsRect {public int left,top,right,bottom;}
    delegate int CreateController(IntPtr env,IntPtr window,IControllerReady ready);
    delegate int GetCore(IntPtr controller,out IntPtr core);
    delegate int ApplyBounds(IntPtr controller,BoundsRect bounds);
    delegate int ActionCall(IntPtr target);
    delegate int SetVisible(IntPtr controller,int visible);
    delegate int Navigate(IntPtr core,[MarshalAs(UnmanagedType.LPWStr)]string url);
    delegate int Execute(IntPtr core,[MarshalAs(UnmanagedType.LPWStr)]string script,IScriptReady result);
    // Slots in the original, version-stable WebView2 COM interfaces (including IUnknown).
    static T Method<T>(IntPtr obj,int slot) where T:class {
        var entry=Marshal.ReadIntPtr(Marshal.ReadIntPtr(obj),slot*IntPtr.Size);
        return (T)(object)Marshal.GetDelegateForFunctionPointer(entry,typeof(T));
    }
    readonly Assets site;
    readonly string folder;
    readonly bool test;
    IntPtr controller,core;
    bool allowClose,closing;
    string preparedUpdater;
    int attempts;
    readonly System.Windows.Forms.Timer timer=new System.Windows.Forms.Timer();
    static string report;
    static void Failure(Exception ex) {
        Environment.ExitCode=1;
        if(report!=null)File.WriteAllText(report,ex.ToString());
        else MessageBox.Show(ex.Message,"Nexus Notes",MessageBoxButtons.OK,MessageBoxIcon.Error);
    }
    Nexus(bool smoke) {
        AutoScaleMode=AutoScaleMode.None;
        test=smoke;
        folder=test?Path.Combine(Path.GetTempPath(),"NexusNotesPublic-Check"):Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"NexusNotes","Data");
        Directory.CreateDirectory(folder);
        var loader=Path.Combine(folder,"WebView2Loader.dll");
        using(var input=Assembly.GetExecutingAssembly().GetManifestResourceStream("loader"))
        using(var file=new FileStream(loader,FileMode.Create,FileAccess.Write,FileShare.None))input.CopyTo(file);
        if(LoadLibrary(loader)==IntPtr.Zero)throw new System.ComponentModel.Win32Exception(Marshal.GetLastWin32Error());
        Text="Nexus Notes";
        Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        BackColor=Color.FromArgb(24,24,30);
        StartPosition=FormStartPosition.CenterScreen;
        Size=new Size(1280,850);
        MinimumSize=new Size(460,400);
        if(test){ShowInTaskbar=false;StartPosition=FormStartPosition.Manual;Location=new Point(-4000,-4000);}
        int probe=0;
        if(DwmSetWindowAttribute(Handle,35,ref probe,4)!=0)UseDarkFrame();
        else{
            int caption=0x001E1818;
            DwmSetWindowAttribute(Handle,35,ref caption,4);
        }
        site=new Assets(test?46314:46313);
        timer.Interval=350;
        timer.Tick+=(sender,e)=>Poll();
        Shown+=(sender,e)=>{
            try{Marshal.ThrowExceptionForHR(CreateCoreWebView2EnvironmentWithOptions(null,Path.Combine(folder,"Profile"),IntPtr.Zero,this));}
            catch(Exception err){Fail(err);}
        };
    }
    void Fail(Exception ex){DiscardUpdate();Failure(ex);allowClose=true;BeginInvoke(new Action(Close));}
    int IEnvironmentReady.Invoke(int hr,IntPtr env){
        try{
            Marshal.ThrowExceptionForHR(hr);
            Marshal.ThrowExceptionForHR(Method<CreateController>(env,3)(env,Handle,this));
        }catch(Exception err){Fail(err);}
        return 0;
    }
    int IControllerReady.Invoke(int hr,IntPtr obj){
        try{
            Marshal.ThrowExceptionForHR(hr);
            controller=obj;
            Marshal.AddRef(controller);
            Marshal.ThrowExceptionForHR(Method<GetCore>(obj,25)(obj,out core));
            ResizeView();
            Marshal.ThrowExceptionForHR(Method<SetVisible>(obj,4)(obj,1));
            Marshal.ThrowExceptionForHR(Method<Navigate>(core,5)(core,site.Origin+"/?desktop=1"));
            if(test)timer.Start();
            else ThreadPool.QueueUserWorkItem(_=>CheckUpdates());
        }catch(Exception err){Fail(err);}
        return 0;
    }
    void CheckUpdates() {
        try {
            var available=UpdateClient.Check();
            if(available!=null)BeginInvoke(new Action(()=>OfferUpdate(available)));
        } catch(Exception error) { Debug.WriteLine(error); }
    }
    void OfferUpdate(UpdateClient available) {
        if(closing || IsDisposed) return;
        if(MessageBox.Show(this,"Доступна версия "+available.Version.ToString(3)+
            ". Скачать патч, сохранить заметки и перезапустить приложение?",
            Text,MessageBoxButtons.YesNo,MessageBoxIcon.Question) != DialogResult.Yes) return;
        ThreadPool.QueueUserWorkItem(_=>{
            try {
                var bytes=available.Fetch();
                BeginInvoke(new Action(()=>PrepareUpdate(bytes)));
            } catch(Exception error) {
                Debug.WriteLine(error);
                try { BeginInvoke(new Action(()=>MessageBox.Show(this,"Не удалось скачать обновление. Повторите попытку при следующем запуске.\n\n"+error.Message,
                    Text,MessageBoxButtons.OK,MessageBoxIcon.Warning))); }
                catch(InvalidOperationException) { }
            }
        });
    }
    void PrepareUpdate(byte[] bytes) {
        if(closing || IsDisposed) return;
        string directory=Path.Combine(Path.GetTempPath(),"NexusNotes-Update-"+Guid.NewGuid().ToString("N"));
        try {
            Directory.CreateDirectory(directory);
            preparedUpdater=Path.Combine(directory,"Nexus-Notes-Update-x64.exe");
            File.WriteAllBytes(preparedUpdater,bytes);
            Close();
        } catch(Exception error) {
            DiscardUpdate();
            MessageBox.Show(this,error.Message,Text,MessageBoxButtons.OK,MessageBoxIcon.Warning);
        }
    }
    void DiscardUpdate() {
        var path=preparedUpdater;
        preparedUpdater=null;
        if(path==null)return;
        try { File.Delete(path);Directory.Delete(Path.GetDirectoryName(path)); }
        catch(IOException) { }
        catch(UnauthorizedAccessException) { }
    }
    void LaunchUpdate() {
        if(preparedUpdater==null)return;
        try {
            using(var parent=Process.GetCurrentProcess())
            using(var updater=Process.Start(new ProcessStartInfo(preparedUpdater,
                "--apply \""+Application.ExecutablePath+"\" "+parent.Id+" "+parent.StartTime.ToUniversalTime().Ticks) {
                    WorkingDirectory=Path.GetDirectoryName(preparedUpdater),UseShellExecute=false
                }))
                if(updater==null)throw new IOException("Не удалось запустить обновление.");
        } catch(Exception error) {
            DiscardUpdate();
            MessageBox.Show(error.Message,"Nexus Notes",MessageBoxButtons.OK,MessageBoxIcon.Warning);
        }
    }
    void ResizeView(){
        LayoutCaption();
        int inset=customFrame&&WindowState!=FormWindowState.Maximized?Grip:0;
        if(maximize!=null){
            maximize.Text=WindowState==FormWindowState.Maximized?"\uE923":"\uE922";
            maximize.AccessibleName=WindowState==FormWindowState.Maximized?"Восстановить":"Развернуть";
        }
        if(controller!=IntPtr.Zero&&WindowState!=FormWindowState.Minimized)
            Method<ApplyBounds>(controller,6)(controller,new BoundsRect{left=inset,top=customFrame?TitleHeight:0,right=ClientSize.Width-inset,bottom=ClientSize.Height-inset});
        if(customFrame)Invalidate();
    }
    protected override void OnResize(EventArgs e){base.OnResize(e);ResizeView();}
    void Poll(){
        if(++attempts>55){
            timer.Stop();
            if(test)Fail(new TimeoutException(File.Exists(report)?File.ReadAllText(report):"Приложение не ответило вовремя."));
            else{
                closing=false;
                DiscardUpdate();
                MessageBox.Show(this,"Приложение не подтвердило сохранение. Попробуйте ещё раз.",Text);
            }
            return;
        }
        string script=test?"!document.querySelector('[data-title]')?JSON.stringify([location.href,document.readyState,document.body?.innerText?.slice(0,150)]):(document.querySelector('.k-task') && getComputedStyle(document.querySelector('.k-task .editable')).fontSize==='12px' && document.querySelector('.mini [marker-end]') && !document.querySelector('.chips') && document.querySelector('#deadline') && document.querySelector('[data-a=select-start]') ? window.nexusClosing() : 'failed')":"window.nexusClosing ? window.nexusClosing() : 'ready'";
        Method<Execute>(core,29)(core,script,this);
    }
    int IScriptReady.Invoke(int hr,string result){
        if(!test&&!closing)return 0;
        if(test)File.WriteAllText(report,hr+" "+result);if(result=="\"ready\""){
            timer.Stop();
            if(test){
                int caption,border;
                bool supported=DwmGetWindowAttribute(Handle,35,out caption,4)==0;
                bool borderSupported=DwmGetWindowAttribute(Handle,34,out border,4)==0;
                if(customFrame){
                    foreach(float factor in new float[]{1f,1.5f,2f}){
                        SetCaptionScale(factor);
                        using(var image=new Bitmap(ClientSize.Width,TitleHeight)){
                            using(var canvas=Graphics.FromImage(image)){
                                canvas.Clear(BackColor);
                                OnPaint(new PaintEventArgs(canvas,new Rectangle(0,0,image.Width,image.Height)));
                            }
                            foreach(Control button in Controls)button.DrawToBitmap(image,button.Bounds);
                            image.Save(Path.Combine(folder,"caption-"+Px(100)+".png"));
                        }
                    }
                    if(FormBorderStyle!=FormBorderStyle.None||Controls.Count!=3||BackColor.GetBrightness()>.2f){
                        Fail(new Exception("Dark frame failed"));return 0;
                    }
                }else if(!supported||caption!=0x001E1818||(borderSupported&&border!=0x003C3131)){
                    Fail(new Exception("Unexpected title bar or border color"));
                    return 0;
                }
                File.WriteAllText(report,"PASS WebView2, customFrame="+customFrame+", caption="+caption+", border="+border+", supported="+(supported&&borderSupported));
            }
            allowClose=true;
            BeginInvoke(new Action(Close));
        }else if(result=="\"failed\""){
            timer.Stop();
            if(test)Fail(new Exception("Не пройдена проверка интерфейса."));
            else{DiscardUpdate();closing=false;MessageBox.Show("Запись не завершена. Скачайте резервную копию в настройках.","Nexus Notes");}
        }
        return 0;
    }
    protected override void OnFormClosing(FormClosingEventArgs e){
        if(!allowClose&&core!=IntPtr.Zero&&e.CloseReason==CloseReason.UserClosing){
            e.Cancel=true;
            if(!closing){closing=true;attempts=0;timer.Start();}
            return;
        }
        base.OnFormClosing(e);
    }
    protected override void OnFormClosed(FormClosedEventArgs e){
        timer.Stop();

        if(controller!=IntPtr.Zero){Method<ActionCall>(controller,24)(controller);Marshal.Release(controller);}
        if(core!=IntPtr.Zero)Marshal.Release(core);
        site.Stop();
        if(allowClose)LaunchUpdate();
        else DiscardUpdate();
        base.OnFormClosed(e);
    }
    [STAThread] static void Main(string[] args){
        bool smoke=args.Length==1&&args[0]=="--self-test";
        if(smoke)report=Path.Combine(Path.GetTempPath(),"NexusNotesPublic-test.txt");
        bool first;
        using(var mutex=new Mutex(true,smoke?"Local\\NexusNotesPublicSelfTest":"Local\\NexusNotesPublicDesktop",out first)){
            if(!first){if(!smoke)MessageBox.Show("Nexus Notes уже открыт.");return;}
            try{EnableDpi();Application.EnableVisualStyles();Application.Run(new Nexus(smoke));}
            catch(Exception ex){Failure(ex);}
        }
    }
}
