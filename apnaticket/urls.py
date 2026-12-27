from django.urls import path, include
from rest_framework.routers import DefaultRouter
from tickets.views import TicketViewSet, dashboard

router = DefaultRouter()
router.register("tickets", TicketViewSet)
urlpatterns = [path("api/dashboard/", dashboard), path("api/", include(router.urls))]
