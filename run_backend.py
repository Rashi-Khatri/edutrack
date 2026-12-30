import uvicorn

if __name__ == "__main__":
    print("=" * 60)
    print("🚀 Starting EduTrack FastAPI Backend...")
    print("📖 OpenAPI / Swagger Docs: http://127.0.0.1:8000/docs")
    print("⚡ Health Check:           http://127.0.0.1:8000/health")
    print("=" * 60)
    uvicorn.run("app.main:app", host="127.0.0.1", port=8000, reload=True)
