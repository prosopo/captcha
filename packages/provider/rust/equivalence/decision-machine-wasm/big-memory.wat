;; Starts with more memory than the cap allows.
(module
  (memory (export "memory") 2000)
  (func (export "dm_alloc") (param i32) (result i32) (i32.const 1024))
  (func (export "decide") (param i32 i32) (result i64) (i64.const 0)))
