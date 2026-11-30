from fastapi import APIRouter

router = APIRouter()


@router.get("/")
async def get_languages():
    return {
        "languages": [
            {
                "code": "te",
                "name": "Telugu"
            },
            {
                "code": "hi",
                "name": "Hindi"
            }
        ]
    }