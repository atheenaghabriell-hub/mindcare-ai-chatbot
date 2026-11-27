

<?php $__env->startSection('title', 'Aggregate usage metrics'); ?>

<?php $__env->startSection('content'); ?>
<h1>Aggregate usage metrics</h1>
<p class="muted">Counts only. This page does not display user identities, messages, mood details, or sentiment labels. AI usage logs contain metadata only, never prompts or responses.</p>
<div class="grid">
    <section class="card"><div class="muted">Accounts</div><div class="stat"><?php echo e($userCount); ?></div></section>
    <section class="card"><div class="muted">Conversations</div><div class="stat"><?php echo e($conversationCount); ?></div></section>
    <section class="card"><div class="muted">Messages</div><div class="stat"><?php echo e($messageCount); ?></div></section>
    <section class="card"><div class="muted">Mood check-ins</div><div class="stat"><?php echo e($moodLogCount); ?></div></section>
    <section class="card"><div class="muted">Opt-in safety flags, last 30 days</div><div class="stat"><?php echo e($crisisEventsLast30Days); ?></div></section>
    <section class="card"><div class="muted">AI requests, last 30 days</div><div class="stat"><?php echo e($aiRequestsLast30Days); ?></div></section>
    <section class="card"><div class="muted">AI request failures</div><div class="stat"><?php echo e($aiFailuresLast30Days); ?></div></section>
</div>
<p><a href="<?php echo e(route('admin.safety-reviews')); ?>">Open metadata-only safety review queue</a></p>
<?php $__env->stopSection(); ?>

<?php echo $__env->make('layouts.app', array_diff_key(get_defined_vars(), ['__data' => 1, '__path' => 1]))->render(); ?><?php /**PATH C:\Users\Atheena\Desktop\capstone_prototype\mindcare-ai-chatbot\resources\views/admin/analytics.blade.php ENDPATH**/ ?>