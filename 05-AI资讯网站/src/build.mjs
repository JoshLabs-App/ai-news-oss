#!/usr/bin/env node
/**
 * 兼容入口：支持 `node src/build.mjs` 与 `node build.mjs` 双路径直接调用
 */
import "../build.mjs";
