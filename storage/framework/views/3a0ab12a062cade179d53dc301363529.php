

<?php $__env->startSection('title', 'Sign in'); ?>

<?php $__env->startSection('content'); ?>
<section class="card" style="max-width:480px;margin:24px auto">
    <h1><?php echo e($adminMode ? 'Administrator sign in' : 'Welcome back'); ?></h1>
    <p class="muted">
        <?php echo e($adminMode ? 'Use your existing administrator account. This page does not grant admin access.' : 'Sign in to view your private MindCare workspace.'); ?>

    </p>
    <form method="POST" action="<?php echo e($adminMode ? route('admin.login.store') : route('login.store')); ?>">
        <?php echo csrf_field(); ?>
        <label for="email">Email</label>
        <input id="email" name="email" type="email" value="<?php echo e(old('email')); ?>" autocomplete="email" required autofocus>
        <label for="password">Password</label>
        <input id="password" name="password" type="password" autocomplete="current-password" required>
        <?php if (! ($adminMode)): ?>
            <label><input type="checkbox" name="remember" value="1" style="width:auto"> Keep me signed in</label>
        <?php endif; ?>
        <p><button type="submit">Sign in</button></p>
    </form>
    <?php if($adminMode): ?>
        <p class="small"><a href="<?php echo e(route('login')); ?>">Return to regular sign in</a></p>
    <?php else: ?>
        <p class="small">New here? <a href="<?php echo e(route('register')); ?>">Create an account</a></p>
        <p class="small">Administrator? <a href="<?php echo e(route('admin.login')); ?>">Admin sign in</a></p>
    <?php endif; ?>
</section>
<?php $__env->stopSection(); ?>

<?php echo $__env->make('layouts.app', array_diff_key(get_defined_vars(), ['__data' => 1, '__path' => 1]))->render(); ?><?php /**PATH C:\Users\Atheena\Desktop\capstone_prototype\mindcare-ai-chatbot\resources\views/auth/login.blade.php ENDPATH**/ ?>