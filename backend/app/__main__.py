import os

import uvicorn


def main() -> None:
    uvicorn.run(
        "app.server:app",
        host=os.getenv("MYCOMIND_HOST", "127.0.0.1"),
        port=int(os.getenv("MYCOMIND_PORT", "4321")),
        reload=False,
    )


if __name__ == "__main__":
    main()
