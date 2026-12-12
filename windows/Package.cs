using System;
using System.IO;
using System.Reflection;

// Build a per-user Windows Installer package with one embedded cabinet.
class Package {
    static dynamic installer, database;
    static string Id() { return Guid.NewGuid().ToString("B").ToUpperInvariant(); }
    static void Sql(string sql) {
        dynamic view = database.OpenView(sql);
        try { view.Execute(); }
        catch { Console.Error.WriteLine(sql); throw; }
        finally { view.Close(); }
    }
    static void Table(string name, string columns) {
        Sql("CREATE TABLE `" + name + "` (" + columns + ")");
    }
    static void Row(string table, string columns, params object[] values) {
        var fields = Array.ConvertAll(columns.Split(','), key => "`"+key+"`");
        var data = Array.ConvertAll(values, value => value is int ? value.ToString() : "'" + value.ToString().Replace("'","''") + "'");
        Sql("INSERT INTO `"+table+"` ("+String.Join(",",fields)+") VALUES ("+String.Join(",",data)+")");
    }
    static void Stream(string table, string name, string file) {
        dynamic record=installer.CreateRecord(2);
        record.StringData[1]=name;
        record.SetStream(2,Path.GetFullPath(file));
        dynamic view=database.OpenView("INSERT INTO `"+table+"` (`Name`,`Data`) VALUES (?,?)");
        view.Execute(record);
        view.Close();
    }
    static void Property(string name,string value) { Row("Property","Property,Value",name,value); }
    static void Main(string[] args) {
        installer=Activator.CreateInstance(Type.GetTypeFromProgID("WindowsInstaller.Installer"));
        database=installer.OpenDatabase(Path.GetFullPath(args[0]),3);
        var app=new FileInfo("Nexus Notes.exe");
        string version=AssemblyName.GetAssemblyName(app.FullName).Version.ToString(3);
        string upgrade="{83B90AF1-AC60-4460-AD2F-7CE0D209C134}";
        dynamic info=database.SummaryInformation[20];
        info.Property[2]="Installation Database";
        info.Property[3]="Nexus Notes";
        info.Property[4]="Nexus Notes";
        info.Property[7]="x64;1033";
        info.Property[9]=Id();
        info.Property[14]=500;
        info.Property[15]=10;
        info.Property[18]="Nexus Notes packaging";
        info.Persist();

        Table("Property","`Property` CHAR(72) NOT NULL, `Value` CHAR(0) NOT NULL LOCALIZABLE PRIMARY KEY `Property`");
        Property("ProductCode",Id());
        Property("UpgradeCode",upgrade);
        Property("ProductName","Nexus Notes");
        Property("ProductVersion",version);
        Property("ProductLanguage","1033");
        Property("Manufacturer","Nexus Notes");
        Property("INSTALLLEVEL","1");
        Property("ARPPRODUCTICON","Nexus.ico");
        Property("ARPNOMODIFY","1");
        Property("SecureCustomProperties","OLDNEXUS;NEWERNEXUS");
        Table("Upgrade","`UpgradeCode` CHAR(38) NOT NULL, `VersionMin` CHAR(20), `VersionMax` CHAR(20), `Language` CHAR(255), `Attributes` LONG NOT NULL, `Remove` CHAR(255), `ActionProperty` CHAR(72) NOT NULL PRIMARY KEY `UpgradeCode`,`VersionMin`,`VersionMax`,`Language`,`Attributes`");
        Row("Upgrade","UpgradeCode,VersionMax,Attributes,ActionProperty",upgrade,version,512,"OLDNEXUS");
        Row("Upgrade","UpgradeCode,VersionMin,Attributes,ActionProperty",upgrade,version,2,"NEWERNEXUS");
        Table("LaunchCondition","`Condition` CHAR(255) NOT NULL, `Description` CHAR(255) NOT NULL LOCALIZABLE PRIMARY KEY `Condition`");
        Row("LaunchCondition","Condition,Description","Installed OR NOT NEWERNEXUS","A newer version of Nexus Notes is already installed.");
        Table("Directory","`Directory` CHAR(72) NOT NULL, `Directory_Parent` CHAR(72), `DefaultDir` CHAR(255) NOT NULL LOCALIZABLE PRIMARY KEY `Directory`");
        Row("Directory","Directory,DefaultDir","TARGETDIR","SourceDir");
        Row("Directory","Directory,Directory_Parent,DefaultDir","LocalAppDataFolder","TARGETDIR",".");
        Row("Directory","Directory,Directory_Parent,DefaultDir","ProgramsDir","LocalAppDataFolder","Programs");
        Row("Directory","Directory,Directory_Parent,DefaultDir","INSTALLDIR","ProgramsDir","NEXUSNOT|Nexus Notes");
        Row("Directory","Directory,Directory_Parent,DefaultDir","ProgramMenuFolder","TARGETDIR",".");
        Row("Directory","Directory,Directory_Parent,DefaultDir","DesktopFolder","TARGETDIR",".");
        Table("Component","`Component` CHAR(72) NOT NULL, `ComponentId` CHAR(38), `Directory_` CHAR(72) NOT NULL, `Attributes` SHORT NOT NULL, `Condition` CHAR(255), `KeyPath` CHAR(72) PRIMARY KEY `Component`");
        Row("Component","Component,ComponentId,Directory_,Attributes,KeyPath","App","{DA223CB2-9634-4DD4-98ED-5095E174F615}","INSTALLDIR",260,"AppKey");
        Table("Registry","`Registry` CHAR(72) NOT NULL, `Root` SHORT NOT NULL, `Key` CHAR(255) NOT NULL LOCALIZABLE, `Name` CHAR(255) LOCALIZABLE, `Value` CHAR(0) LOCALIZABLE, `Component_` CHAR(72) NOT NULL PRIMARY KEY `Registry`");
        Row("Registry","Registry,Root,Key,Name,Value,Component_","AppKey",1,@"Software\NexusNotes\Setup","Version",version,"App");
        Table("Feature","`Feature` CHAR(38) NOT NULL, `Feature_Parent` CHAR(38), `Title` CHAR(64) LOCALIZABLE, `Description` CHAR(255) LOCALIZABLE, `Display` SHORT, `Level` SHORT NOT NULL, `Directory_` CHAR(72), `Attributes` SHORT NOT NULL PRIMARY KEY `Feature`");
        Row("Feature","Feature,Title,Display,Level,Directory_,Attributes","Main","Nexus Notes",1,1,"INSTALLDIR",0);
        Table("FeatureComponents","`Feature_` CHAR(38) NOT NULL, `Component_` CHAR(72) NOT NULL PRIMARY KEY `Feature_`,`Component_`");
        Row("FeatureComponents","Feature_,Component_","Main","App");
        Table("File","`File` CHAR(72) NOT NULL, `Component_` CHAR(72) NOT NULL, `FileName` CHAR(255) NOT NULL LOCALIZABLE, `FileSize` LONG NOT NULL, `Version` CHAR(72), `Language` CHAR(20), `Attributes` SHORT, `Sequence` SHORT NOT NULL PRIMARY KEY `File`");
        Row("File","File,Component_,FileName,FileSize,Version,Attributes,Sequence","NexusExe","App","NEXUSNOT.EXE|Nexus Notes.exe",(int)app.Length,version+".0",16384,1);
        Table("Media","`DiskId` SHORT NOT NULL, `LastSequence` LONG NOT NULL, `DiskPrompt` CHAR(64) LOCALIZABLE, `Cabinet` CHAR(255), `VolumeLabel` CHAR(32), `Source` CHAR(72) PRIMARY KEY `DiskId`");
        Row("Media","DiskId,LastSequence,Cabinet",1,1,"#app.cab");
        Stream("_Streams","app.cab",args[1]);
        Table("Icon","`Name` CHAR(72) NOT NULL, `Data` OBJECT NOT NULL PRIMARY KEY `Name`");
        Stream("Icon","Nexus.ico","windows/Nexus.ico");
        Table("Shortcut","`Shortcut` CHAR(72) NOT NULL, `Directory_` CHAR(72) NOT NULL, `Name` CHAR(128) NOT NULL LOCALIZABLE, `Component_` CHAR(72) NOT NULL, `Target` CHAR(72) NOT NULL, `Arguments` CHAR(255), `Description` CHAR(255) LOCALIZABLE, `Hotkey` SHORT, `Icon_` CHAR(72), `IconIndex` SHORT, `ShowCmd` SHORT, `WkDir` CHAR(72) PRIMARY KEY `Shortcut`");
        foreach(string directory in new[]{"ProgramMenuFolder","DesktopFolder"})
            Row("Shortcut","Shortcut,Directory_,Name,Component_,Target,Icon_,IconIndex,WkDir","Link"+directory,directory,"NEXUSNOT|Nexus Notes","App","[#NexusExe]","Nexus.ico",0,"INSTALLDIR");
        Table("InstallExecuteSequence","`Action` CHAR(72) NOT NULL, `Condition` CHAR(255), `Sequence` SHORT PRIMARY KEY `Action`");
        string[] actions={
            "FindRelatedProducts","LaunchConditions","ValidateProductID","CostInitialize","FileCost","CostFinalize","InstallValidate","InstallInitialize",
            "RemoveExistingProducts","ProcessComponents","UnpublishFeatures","RemoveRegistryValues","RemoveShortcuts","RemoveFiles","InstallFiles",
            "CreateShortcuts","WriteRegistryValues","RegisterUser","RegisterProduct","PublishFeatures","PublishProduct","InstallFinalize"
        };
        int sequence=100;
        foreach(string action in actions) {
            Row("InstallExecuteSequence","Action,Sequence",action,sequence);
            sequence+=100;
        }
        database.Commit();
    }
}
