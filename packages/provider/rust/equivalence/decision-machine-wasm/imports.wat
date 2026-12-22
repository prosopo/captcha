;; Imports a function, which a machine may not.
(module
  (import "env" "now" (func $now (result f64)))
  (memory (export "memory") 1)
  (func (export "dm_alloc") (param i32) (result i32) (i32.const 1024))
  (func (export "decide") (param i32 i32) (result i64) (i64.const 0)))
