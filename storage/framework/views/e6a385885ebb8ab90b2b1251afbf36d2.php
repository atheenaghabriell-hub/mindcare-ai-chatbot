

<?php $__env->startSection('title', 'Safety review metadata'); ?>

<?php $__env->startSection('content'); ?>
<h1>Safety review metadata</h1>
<div class="notice warning">This queue is not monitored continuously and is not an emergency response service. It contains only opt-in case references and timestamps; no user identity or message content is shown. Records expire after 30 days.</div>
<section class="card">
    <?php $__empty_1 = true; $__currentLoopData = $events; $__env->addLoop($__currentLoopData); foreach($__currentLoopData as $event): $__env->incrementLoopIndices(); $loop = $__env->getLastLoop(); $__empty_1 = false; ?>
        <div class="mc-row"><span>Case <?php echo e(hash_hmac('sha256', (string) $event->id, config('app.key'))); ?></span><span class="muted"><?php echo e($event->detected_at->toDayDateTimeString()); ?></span><span class="muted small">Expires <?php echo e($event->expires_at->toDateString()); ?></span></div>
    <?php endforeach; $__env->popLoop(); $loop = $__env->getLastLoop(); if ($__empty_1): ?>
        <p class="muted">No active opt-in safety review records.</p>
    <?php endif; ?>
    <?php echo e($events->links()); ?>

</section>
<?php $__env->stopSection(); ?>

<?php echo $__env->make('layouts.app', array_diff_key(get_defined_vars(), ['__data' => 1, '__path' => 1]))->render(); ?><?php /**PATH C:\Users\Atheena\Desktop\capstone_prototype\mindcare-ai-chatbot\resources\views/admin/safety-reviews.blade.php ENDPATH**/ ?>