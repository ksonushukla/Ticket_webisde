from django.core.validators import MinValueValidator, RegexValidator
from django.db import models

class Ticket(models.Model):
    pnr = models.CharField(max_length=20, unique=True, null=True, editable=False)
    passenger_name = models.CharField(max_length=100)
    mobile = models.CharField(max_length=10, validators=[RegexValidator(r"^\d{10}$", "Enter a 10 digit mobile number.")])
    from_city = models.CharField(max_length=60)
    to_city = models.CharField(max_length=60)
    travel_date = models.DateField()
    travel_time = models.TimeField()
    seat_number = models.CharField(max_length=10)
    price = models.DecimalField(max_digits=10, decimal_places=2, validators=[MinValueValidator(1)])
    payment_method = models.CharField(max_length=4, choices=[(x, x) for x in ("Cash", "UPI", "Card")])
    payment_status = models.CharField(max_length=7, choices=[(x, x) for x in ("Paid", "Pending")])
    booking_date = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-id"]

    def save(self, *args, **kwargs):
        super().save(*args, **kwargs)
        if not self.pnr:
            self.pnr = f"APT{1000 + self.id}"
            Ticket.objects.filter(pk=self.pk).update(pnr=self.pnr)
