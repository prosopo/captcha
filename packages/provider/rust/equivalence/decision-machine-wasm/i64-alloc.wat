;; A dm_alloc that takes an i64, which a JavaScript Number cannot be passed as.
(module
  (memory (export "memory") 1)
  (func (export "dm_alloc") (param i64) (result i32) (i32.const 1024))
  (func (export "decide") (param i32 i32) (result i64) (i64.const 0)))
