from django.db import models


class ExternalContest(models.Model):
    platform = models.CharField(max_length=30)
    external_id = models.CharField(max_length=100)
    name = models.CharField(max_length=255)
    url = models.URLField()
    start_at = models.DateTimeField()
    duration_seconds = models.PositiveIntegerField()
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["start_at"]
        constraints = [
            models.UniqueConstraint(fields=["platform", "external_id"],
                                    name="unique_external_contest"),
        ]

    def __str__(self):
        return f"[{self.platform}] {self.name}"