;; Every entry point traps.
(module
  (memory (export "memory") 1)
  (func (export "dm_alloc") (param i32) (result i32) (i32.const 1024))
  (func (export "decide") (param i32 i32) (result i64) unreachable)
  (func (export "route") (param i32 i32) (result i64) unreachable)
  (func (export "requiredCounters") (param i32 i32) (result i64) unreachable))
