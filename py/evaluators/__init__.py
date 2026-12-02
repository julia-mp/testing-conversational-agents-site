"""Site shim for evaluators/__init__.py.

The real module builds the EVALUATORS registry, which constructs the LLM judges
(litellm client). The browser only runs the deterministic evaluators, so this
package init is empty and site_bridge.py imports them one by one.
"""
