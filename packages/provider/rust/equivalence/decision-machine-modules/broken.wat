;; A callModule module that imports a function, so it cannot be instantiated.
(module
  (import "env" "f" (func))
  (memory (export "memory") 1)
  (func (export "dm_alloc") (param i32) (result i32) (i32.const 0))
  (func (export "dm_free") (param i32 i32))
  (func (export "dm_evaluate") (param i32 i32) (result i64) (i64.const 0)))
