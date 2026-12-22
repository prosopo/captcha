;; An icon order route whose settings fail the targets plus decoys refine.
(module
  (memory (export "memory") 1)
  (global $heap (mut i32) (i32.const 4096))
  (func (export "dm_alloc") (param $len i32) (result i32)
    (local $at i32)
    (local.set $at (global.get $heap))
    (global.set $heap (i32.add (global.get $heap) (local.get $len)))
    (local.get $at))
  (data (i32.const 0) "{\"captchaType\":\"iconOrder\",\"iconOrderTolerance\":5,\"iconOrder\":{\"targetCount\":6,\"decoyCount\":8}}")
  (func (export "route") (param i32 i32) (result i64)
    (i64.or (i64.shl (i64.const 0) (i64.const 32)) (i64.const 95)))
)
