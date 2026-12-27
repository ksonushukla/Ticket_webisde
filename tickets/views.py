from django.db.models import Sum
from django.utils import timezone
from rest_framework import serializers, viewsets
from rest_framework.decorators import api_view
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response
from .models import Ticket

class TicketSerializer(serializers.ModelSerializer):
    class Meta:
        model = Ticket
        fields = "__all__"

class Pages(PageNumberPagination):
    page_size = 10

class TicketViewSet(viewsets.ModelViewSet):
    queryset = Ticket.objects.all()
    serializer_class = TicketSerializer
    pagination_class = Pages

    def get_queryset(self):
        qs = super().get_queryset()
        if self.action != "list":
            return qs
        lookups = {"search": "passenger_name__icontains", "method": "payment_method",
                   "status": "payment_status", "date": "travel_date"}
        for param, lookup in lookups.items():
            value = self.request.query_params.get(param)
            if value:
                qs = qs.filter(**{lookup: value})
        return qs

@api_view(["GET"])
def dashboard(request):
    all_t = Ticket.objects.all()
    today = all_t.filter(booking_date__date=timezone.localdate())
    paid = all_t.filter(payment_status="Paid")
    total = lambda qs: qs.aggregate(s=Sum("price"))["s"] or 0
    return Response({
        "total_tickets": all_t.count(),
        "today_tickets": today.count(),
        "total_earning": total(paid),
        "today_earning": total(today.filter(payment_status="Paid")),
        "cash": total(paid.filter(payment_method="Cash")),
        "upi": total(paid.filter(payment_method="UPI")),
        "card": total(paid.filter(payment_method="Card")),
        "recent": TicketSerializer(all_t[:5], many=True).data,
    })
