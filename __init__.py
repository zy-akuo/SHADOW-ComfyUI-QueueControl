"""
SHADOW-ComfyUI-QueueControl - 任务队列与内存控制
左侧菜单栏插件：中断任务、强制终止、释放内存/显存
"""

from server import PromptServer

from .server import routes

PromptServer.instance.app.add_routes(routes)

WEB_DIRECTORY = "./js"

NODE_CLASS_MAPPINGS = {}
NODE_DISPLAY_NAME_MAPPINGS = {}
