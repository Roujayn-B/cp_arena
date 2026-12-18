"""Uploaded images on Cloudinary (production, when CLOUDINARY_URL is set).

Free hosting wipes the server's disk at every restart, so posters can't stay there.
The database keeps the image's Cloudinary name (e.g. "posters/4f1c....png").
"""
import logging
import os
import uuid

import cloudinary.exceptions
import cloudinary.uploader
from cloudinary.utils import cloudinary_url
from django.core.files.storage import Storage
from django.utils.deconstruct import deconstructible
from rest_framework.exceptions import APIException

logger = logging.getLogger("events")


class ImageHostUnavailable(APIException):
    status_code = 503
    default_detail = "The image could not be uploaded. Please try again in a few minutes."


@deconstructible
class CloudinaryStorage(Storage):
    def get_available_name(self, name, max_length=None):
        # a random name: two clubs uploading "poster.png" never overwrite each other
        folder, filename = os.path.split(name)
        extension = os.path.splitext(filename)[1].lower()
        return f"{folder}/{uuid.uuid4().hex}{extension}".lstrip("/")

    def _save(self, name, content):
        content.seek(0)
        try:
            result = cloudinary.uploader.upload(
                content, public_id=self._public_id(name), resource_type="image", overwrite=False, timeout=20)
        except cloudinary.exceptions.Error as error:
            logger.error("Cloudinary upload failed: %s", error)
            raise ImageHostUnavailable from error
        return f"{result['public_id']}.{result['format']}"

    def url(self, name):
        return cloudinary_url(name, secure=True)[0]

    def exists(self, name):
        return False        # names are random

    def delete(self, name):
        cloudinary.uploader.destroy(self._public_id(name), resource_type="image", timeout=20)

    @staticmethod
    def _public_id(name):
        return os.path.splitext(name)[0]
