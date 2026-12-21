"""Private, loopback-only demonstration server."""
import os
import getpass
import uvicorn

if __name__ == "__main__":
    if not os.getenv("SUPPLYGUARD_PASSWORD"):
        pw = getpass.getpass("Choose a local demo password (16+ characters, hidden): ")
        if len(pw)<16:
            raise SystemExit("Please use at least 16 characters.")
        os.environ["SUPPLYGUARD_PASSWORD"] = pw
    print("Open http://127.0.0.1:8000 and sign in as analyst with the password you entered.")
    uvicorn.run("server:app", host="127.0.0.1",port=8000)
