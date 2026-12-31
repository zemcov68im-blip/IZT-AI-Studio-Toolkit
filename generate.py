"""Optional fal adapter. Reads only a studio ZIP. Dry run by default."""
import argparse
import base64
import json
import os
import zipfile


def prepare(path):
    with zipfile.ZipFile(path) as archive:
        if sum(f.file_size for f in archive.infolist()) > 200_000_000:
            raise ValueError("Bundle exceeds 200 MB")
        job = json.loads(archive.read("job.json"))
        if job.get("library") or job.get("media") or job["model"] not in ("Seedance 2.0", "Kling 3.0"):
            raise ValueError("Manual export only. Upload this bundle's files in your video service.")
        prompt = archive.read("prompt.txt").decode("utf-8")
        duration = job["duration"]
        if not isinstance(duration, int) or not 3 <= duration <= 15:
            raise ValueError("Use a whole number of seconds between 3 and 15")
        images = job["images"]
        if not images:
            raise ValueError("Attach at least one JPEG reference in Studio")
        def jpeg(name):
            raw = archive.read(name)
            if not raw.startswith(b"\xff\xd8\xff"):
                raise ValueError("Expected JPEG")
            return "data:image/jpeg;base64," + base64.b64encode(raw).decode()
        args = dict(prompt=prompt, duration=str(duration), generate_audio=True)
        if job["model"] == "Seedance 2.0":
            if duration < 4 or len(images) > 9:
                raise ValueError("Seedance requires 4–15 seconds and 1–9 images")
            args.update(image_urls=[jpeg(x) for x in images], aspect_ratio=job["ratio"])
            return "bytedance/seedance-2.0/reference-to-video", args
        if job["model"] == "Kling 3.0":
            if not job["first"]:
                raise ValueError("Kling needs a reference on the first shot")
            args.update(start_image_url=jpeg(images[0]))
            return "fal-ai/kling-video/v3/standard/image-to-video", args
        raise ValueError("Select Seedance or Kling in Studio and export again")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("bundle")
    parser.add_argument("--submit", action="store_true", help="Send to fal and incur charges")
    options = parser.parse_args()
    endpoint, args = prepare(options.bundle)
    print(endpoint, args["duration"], "s,", len(args.get("image_urls", [1])), "image(s)")
    if options.submit:
        if not os.getenv("FAL_KEY"):
            raise SystemExit("Set FAL_KEY locally before submitting")
        import fal_client
        if input("Send prompt and images to fal for paid generation? Type YES: ") != "YES":
            raise SystemExit("Cancelled")
        handle = fal_client.submit(endpoint, arguments=args)
        print("Request ID:", handle.request_id, flush=True)
        print(handle.get()["video"]["url"])
    else:
        print("Dry run only. No data sent.")
