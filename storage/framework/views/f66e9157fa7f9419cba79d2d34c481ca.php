

<?php $__env->startSection('title', $conversation->title); ?>

<?php $__env->startSection('content'); ?>
<div class="mc-row"><div><a href="<?php echo e(route('conversations.index')); ?>">← History</a><h1><?php echo e($conversation->title); ?></h1></div>
    <form method="POST" action="<?php echo e(route('conversations.destroy', $conversation)); ?>" onsubmit="return confirm('Delete this conversation?')"><?php echo csrf_field(); ?> <?php echo method_field('DELETE'); ?><button class="danger" type="submit">Delete conversation</button></form>
</div>
<div class="notice warning"><strong>Not for emergencies:</strong> This AI is not a therapist and cannot contact emergency services. If you may be in immediate danger, contact your local emergency number or nearest emergency department.</div>
<?php $__currentLoopData = $messages; $__env->addLoop($__currentLoopData); foreach($__currentLoopData as $message): $__env->incrementLoopIndices(); $loop = $__env->getLastLoop(); ?>
    <article class="message <?php echo e($message->role === 'user' ? 'user' : 'assistant'); ?>"><strong><?php echo e($message->role === 'user' ? 'You' : 'MindCare assistant'); ?></strong><div><?php echo e($message->content); ?></div></article>
<?php endforeach; $__env->popLoop(); $loop = $__env->getLastLoop(); ?>
<?php echo e($messages->links()); ?>

<section class="card">
    <?php if(!auth()->user()->hasConsentedToGeminiSharing()): ?>
        <p>AI chat is off until you opt in to sending messages to Gemini. Your messages are not sent to Gemini without your consent.</p>
        <a class="button" href="<?php echo e(route('settings.privacy')); ?>">Review privacy settings</a>
    <?php else: ?>
        <form method="POST" action="<?php echo e(route('messages.store', $conversation)); ?>">
            <?php echo csrf_field(); ?>
            <label for="content">Share what’s on your mind</label>
            <textarea id="content" name="content" maxlength="4000" required><?php echo e(old('content')); ?></textarea>
            <p class="muted small">Your message and up to the recent turns in this conversation may be sent to Gemini. Don’t include details you don’t want processed by the AI provider.</p>
            <button type="submit">Send message</button>
        </form>
    <?php endif; ?>
</section>
<?php $__env->stopSection(); ?>

<?php echo $__env->make('layouts.app', array_diff_key(get_defined_vars(), ['__data' => 1, '__path' => 1]))->render(); ?><?php /**PATH C:\Users\Atheena\Desktop\capstone_prototype\mindcare-ai-chatbot\resources\views/chat/show.blade.php ENDPATH**/ ?>