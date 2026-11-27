<?php $__env->startSection('title', $conversation->title); ?>

<?php $__env->startSection('content'); ?>
<div class="mc-row"><div><a href="<?php echo e(route('conversations.index')); ?>">← History</a><h1><?php echo e($conversation->title); ?></h1></div>
    <form method="POST" action="<?php echo e(route('conversations.destroy', $conversation)); ?>" onsubmit="return confirm('Delete this conversation?')"><?php echo csrf_field(); ?> <?php echo method_field('DELETE'); ?><button class="danger" type="submit">Delete conversation</button></form>
</div>
<div class="notice warning"><strong>Not for emergencies:</strong> This AI is not a therapist and cannot contact emergency services. If you may be in immediate danger, contact your local emergency number or nearest emergency department.</div>
<div id="chat-messages" aria-live="polite">
    <?php $__currentLoopData = $messages; $__env->addLoop($__currentLoopData); foreach($__currentLoopData as $message): $__env->incrementLoopIndices(); $loop = $__env->getLastLoop(); ?>
        <article class="message <?php echo e($message->role === 'user' ? 'user' : 'assistant'); ?>"><strong><?php echo e($message->role === 'user' ? 'You' : 'MindCare assistant'); ?></strong><div><?php echo e($message->content); ?></div></article>
    <?php endforeach; $__env->popLoop(); $loop = $__env->getLastLoop(); ?>
</div>
<?php echo e($messages->links()); ?>

<section class="card">
    <?php if(!auth()->user()->hasConsentedToGeminiSharing()): ?>
        <p>AI chat is off until you opt in to sending messages to Gemini. Your messages are not sent to Gemini without your consent.</p>
        <form method="POST" action="<?php echo e(route('settings.privacy.update')); ?>">
            <?php echo csrf_field(); ?> <?php echo method_field('PUT'); ?>
            <input type="hidden" name="gemini_consent" value="1">
            <input type="hidden" name="context_memory_enabled" value="<?php echo e(auth()->user()->context_memory_enabled ? '1' : '0'); ?>">
            <input type="hidden" name="crisis_review_consent" value="<?php echo e(auth()->user()->crisis_review_consented_at !== null ? '1' : '0'); ?>">
            <button type="submit">Enable Gemini AI Chat</button>
        </form>
        <p class="muted small">Enabling this allows your chat messages to be sent to Google Gemini. You can change this anytime in <a href="<?php echo e(route('settings.privacy')); ?>">privacy settings</a>.</p>
    <?php else: ?>
        <form id="chat-form" method="POST" action="<?php echo e(route('messages.store', $conversation)); ?>">
            <?php echo csrf_field(); ?>
            <label for="companion-mode">Choose a companion mode</label>
            <select id="companion-mode" name="companion_mode">
                <option value="supportive_listener">Supportive Listener</option>
                <option value="guided_reflection">Guided Reflection</option>
                <option value="calm_grounding">Calm &amp; Grounding</option>
            </select>
            <?php if($messages->isEmpty()): ?>
                <div class="my-3" role="group" aria-label="Conversation starter prompts">
                    <p class="muted small">Not sure where to start? Choose a prompt:</p>
                    <button class="btn btn-outline-success btn-sm mb-2" type="button" data-chat-starter="I have been feeling stressed lately, and I would like to talk it through.">Talk through stress</button>
                    <button class="btn btn-outline-success btn-sm mb-2" type="button" data-chat-starter="Help me reflect on what I need most today.">Reflect on today</button>
                    <button class="btn btn-outline-success btn-sm mb-2" type="button" data-chat-starter="Can you guide me through a simple grounding exercise?">Try a grounding exercise</button>
                </div>
            <?php endif; ?>
            <label for="chat-input">Share what’s on your mind</label>
            <textarea id="chat-input" name="content" maxlength="4000" required><?php echo e(old('content')); ?></textarea>
            <p class="muted small">Your message and up to the recent turns in this conversation may be sent to Gemini. Don’t include details you don’t want processed by the AI provider.</p>
            <div id="chat-error" class="alert alert-danger" role="alert" hidden></div>
            <button id="send-button" type="submit">Send message</button>
        </form>
    <?php endif; ?>
</section>
<?php if(auth()->user()->hasConsentedToGeminiSharing() && $messages->isEmpty()): ?>
    <script>
        document.querySelectorAll('[data-chat-starter]').forEach((button) => {
            button.addEventListener('click', () => {
                const input = document.getElementById('chat-input');
                if (!input) return;
                input.value = button.dataset.chatStarter || '';
                input.focus();
            });
        });
    </script>
<?php endif; ?>
<?php $__env->stopSection(); ?>

<?php echo $__env->make('layouts.app', array_diff_key(get_defined_vars(), ['__data' => 1, '__path' => 1]))->render(); ?><?php /**PATH C:\Users\Atheena\Desktop\capstone_prototype\mindcare-ai-chatbot\resources\views/chat/show.blade.php ENDPATH**/ ?>