from rest_framework import generics

from .models import Resource
from .serializers import ResourceSerializer


class ResourceListView(generics.ListAPIView):
    serializer_class = ResourceSerializer

    def get_queryset(self):
        queryset = Resource.objects.filter(is_active=True).exclude(
            verification_status="disabled"
        )
        category = self.request.query_params.get("category")
        region = self.request.query_params.get("region")
        verification_status = self.request.query_params.get("verification_status")
        if category:
            queryset = queryset.filter(category=category)
        if region:
            queryset = queryset.filter(region__icontains=region)
        if verification_status:
            queryset = queryset.filter(verification_status=verification_status)
        return queryset.order_by("name")
