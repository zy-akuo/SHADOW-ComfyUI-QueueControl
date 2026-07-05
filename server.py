"""
SHADOW-ComfyUI-QueueControl - 后端 API
"""

import gc
import logging

import comfy.model_management
import nodes
from aiohttp import web
from server import PromptServer

routes = web.RouteTableDef()

LOG_PREFIX = "[SHADOW-QueueControl]"


def _get_queue_counts():
    server = PromptServer.instance
    running, pending = server.prompt_queue.get_current_queue_volatile()
    return len(running), len(pending)


def _free_memory_now():
    """Immediately unload models and clear caches (same logic as main.py loop)."""
    comfy.model_management.unload_all_models()
    gc.collect()
    comfy.model_management.soft_empty_cache()
    logging.info("%s Memory and VRAM released", LOG_PREFIX)


@routes.get("/queue_control/status")
async def queue_control_status(_request):
    running, pending = _get_queue_counts()
    return web.json_response(
        {
            "running": running,
            "pending": pending,
            "busy": running > 0 or pending > 0,
        }
    )


@routes.post("/queue_control/free_now")
async def queue_control_free_now(_request):
    try:
        _free_memory_now()
        PromptServer.instance.prompt_queue.set_flag("unload_models", True)
        PromptServer.instance.prompt_queue.set_flag("free_memory", True)
        return web.json_response({"ok": True, "message": "Memory and VRAM released"})
    except Exception as exc:
        logging.exception("%s free_now failed", LOG_PREFIX)
        return web.json_response({"ok": False, "error": str(exc)}, status=500)


@routes.post("/queue_control/force_stop")
async def queue_control_force_stop(_request):
    try:
        server = PromptServer.instance

        nodes.interrupt_processing()
        server.prompt_queue.wipe_queue()
        _free_memory_now()

        server.prompt_queue.set_flag("unload_models", True)
        server.prompt_queue.set_flag("free_memory", True)

        running, pending = _get_queue_counts()
        logging.info("%s Force stop completed", LOG_PREFIX)

        return web.json_response(
            {
                "ok": True,
                "message": "All tasks stopped and memory released",
                "running": running,
                "pending": pending,
            }
        )
    except Exception as exc:
        logging.exception("%s force_stop failed", LOG_PREFIX)
        return web.json_response({"ok": False, "error": str(exc)}, status=500)
