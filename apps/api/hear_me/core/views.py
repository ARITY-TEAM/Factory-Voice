from django.http import JsonResponse
from django.views.decorators.http import require_GET

from hear_me.categories import CATEGORY_LABELS


@require_GET
def health(request):
    return JsonResponse({"status": "ok"})


@require_GET
def categories(request):
    payload = [
        {"id": category_id, "display_name": display_name}
        for category_id, display_name in CATEGORY_LABELS.items()
    ]
    return JsonResponse({"categories": payload})
