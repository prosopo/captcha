;; Points its output past the end of its memory.
(module
  (memory (export "memory") 1)
  (func (export "dm_alloc") (param i32) (result i32) (i32.const 1024))
  (func (export "decide") (param i32 i32) (result i64) (i64.const 0x0001000000000010)))
