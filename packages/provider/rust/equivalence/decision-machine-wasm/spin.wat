;; Never returns, so only the time limit stops it.
(module
  (memory (export "memory") 1)
  (func (export "dm_alloc") (param i32) (result i32) (i32.const 1024))
  (func (export "decide") (param i32 i32) (result i64) (loop $forever (br $forever)) (i64.const 0))
  (func (export "route") (param i32 i32) (result i64) (loop $forever (br $forever)) (i64.const 0)))
