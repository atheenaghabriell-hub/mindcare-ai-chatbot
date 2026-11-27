

<?php $__env->startSection('title', 'Conversation history'); ?>

<?php $__env->startSection('content'); ?>
<div class="mc-row"><div><h1>Conversation history</h1><p class="muted">Only you can access your conversations.</p></div>
    <form method="POST" action="<?php echo e(route('conversations.store')); ?>"><?php echo csrf_field(); ?> <input type="hidden" name="title" value="Reflection <?php echo e(now()->format('M j')); ?>"><button type="submit">New conversation</button></form>
</div>
<section class="card">
    <?php $__empty_1 = true; $__currentLoopData = $conversations; $__env->addLoop($__currentLoopData); foreach($__currentLoopData as $conversation): $__env->incrementLoopIndices(); $loop = $__env->getLastLoop(); $__empty_1 = false; ?>
        <div class="mc-row">
            <div><a href="<?php echo e(route('conversations.show', $conversation)); ?>"><strong><?php echo e($conversation->title); ?></strong></a><div class="muted small"><?php echo e($conversation->messages_count); ?> messages · <?php echo e($conversation->last_message_at?->diffForHumans()); ?></div></div>
            <form method="POST" action="<?php echo e(route('conversations.destroy', $conversation)); ?>" onsubmit="return confirm('Delete this conversation and its messages?')"><?php echo csrf_field(); ?> <?php echo method_field('DELETE'); ?><button class="danger" type="submit">Delete</button></form>
        </div>
    <?php endforeach; $__env->popLoop(); $loop = $__env->getLastLoop(); if ($__empty_1): ?>
        <p class="muted">No conversations yet.</p>
    <?php endif; ?>
    <?php echo e($conversations->links()); ?>

</section>
<?php $__env->stopSection(); ?>

<?php echo $__env->make('layouts.app', array_diff_key(get_defined_vars(), ['__data' => 1, '__path' => 1]))->render(); ?><?php /**PATH C:\Users\Atheena\Desktop\capstone_prototype\mindcare-ai-chatbot\resources\views/chat/index.blade.php ENDPATH**/ ?>