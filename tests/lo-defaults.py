#!/usr/bin/python3
# Reads LibreOffice's own configuration through UNO (headless) and prints
# the default save filters and the "Keep current format" question setting.
import subprocess, time, sys, os, uno
from com.sun.star.beans import PropertyValue
prof = "/tmp/lo-profile"
p = subprocess.Popen(["soffice", "--headless", "--invisible", "--norestore",
    f"-env:UserInstallation=file://{prof}",
    "--accept=socket,host=127.0.0.1,port=2202;urp;"],
    stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
ctx = None
for _ in range(120):
    try:
        local = uno.getComponentContext()
        res = local.ServiceManager.createInstanceWithContext("com.sun.star.bridge.UnoUrlResolver", local)
        ctx = res.resolve("uno:socket,host=127.0.0.1,port=2202;urp;StarOffice.ComponentContext")
        break
    except Exception:
        time.sleep(0.5)
if ctx is None:
    print("no LibreOffice"); p.kill(); sys.exit(1)
cp = ctx.ServiceManager.createInstanceWithContext("com.sun.star.configuration.ConfigurationProvider", ctx)
def get(path):
    a = PropertyValue(); a.Name = "nodepath"; a.Value = path
    return cp.createInstanceWithArguments("com.sun.star.configuration.ConfigurationAccess", (a,))
f = get("/org.openoffice.Setup/Office/Factories")
for doc in ("com.sun.star.text.TextDocument", "com.sun.star.sheet.SpreadsheetDocument",
            "com.sun.star.presentation.PresentationDocument"):
    print(doc, "=", f.getByName(doc).ooSetupFactoryDefaultFilter)
print("WarnAlienFormat", "=", get("/org.openoffice.Office.Common/Save/Document").WarnAlienFormat)
try:
    ctx.ServiceManager.createInstanceWithContext("com.sun.star.frame.Desktop", ctx).terminate()
except Exception:
    pass
p.wait(timeout=30)
