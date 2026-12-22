;; An entry point returning i32 rather than i64: the host reads it as a pointer of 0 and its
;; value as the length, as JavaScript's BigInt(result) does.
(module
  (memory (export "memory") 1)
  (data (i32.const 0) "{\"decision\":\"deny\",\"reason\":\"i32\"}")
  (func (export "dm_alloc") (param i32) (result i32) (i32.const 1024))
  (func (export "decide") (param i32 i32) (result i32) (i32.const 34)))
